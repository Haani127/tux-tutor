// Icons: lucide-react only — do not mix libraries
import RippleButton from '../ui/RippleButton';
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
    REGEXP_ONLY_DIGITS,
} from '../ui/input-otp';
import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    Check,
    Circle,
    Eye,
    EyeOff,
    Info,
    SquareChevronRight,
} from "lucide-react"
import Spinner from '../ui/Spinner';
import TuxModel from "../TuxModel"
import { setStoredToken, clearStoredAuth } from "../../utils/auth"
import { API_BASE } from "../../utils/api"
import { apiFetch, AUTH_TIMEOUT_MS } from "../../utils/apiClient"
import { classifyError, ErrorType, isRecoverable } from "../../utils/networkErrors"

const API_BASE_URL = `${API_BASE}/api/auth`
const AUTH_REQUEST = { auth: false, authEndpoint: true, timeout: AUTH_TIMEOUT_MS }
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SLOW_REQUEST_AFTER_MS = 8000
const GOOGLE_SIGN_IN_ERROR = "We couldn't complete Google sign-in. Please try again."

const PASSWORD_RULES = [
    { id: "length", label: "At least 8 characters", test: (pwd) => pwd.length >= 8 },
]

function GoogleLogo({ size = 18 }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            style={{ display: "inline-block", verticalAlign: "middle", flexShrink: 0 }}
            aria-hidden="true"
        >
            <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
        </svg>
    )
}

function SixBoxOTP({ value = "", onChange, onComplete, disabled }) {
    // Animate UI's OTPInput keeps typing, paste, autofill, Backspace and arrow
    // navigation in one input; only the controlled state wiring stays here.
    const handleChange = (code) => {
        const digits = String(code ?? "").replace(/\D/g, "").slice(0, 6)
        onChange(digits)
        if (digits.length === 6 && onComplete) onComplete(digits)
    }

    return (
        <InputOTP
            value={value}
            onChange={handleChange}
            onKeyDown={(event) => {
                if (event.key === "Enter" && value.length === 6 && onComplete) {
                    event.preventDefault()
                    onComplete(value)
                }
            }}
            maxLength={6}
            pattern={REGEXP_ONLY_DIGITS}
            pasteTransformer={(pasted) => String(pasted ?? "").replace(/\D/g, "").slice(0, 6)}
            onPasteCapture={(event) => {
                const pasted = (event.clipboardData?.getData("text/plain") ?? "")
                    .replace(/\D/g, "")
                    .slice(0, 6)
                if (pasted.length === 6) {
                    event.preventDefault()
                    event.stopPropagation()
                    onChange(pasted)
                    if (onComplete) onComplete(pasted)
                }
            }}
            disabled={disabled}
            autoComplete="one-time-code"
            inputMode="numeric"
            aria-label="One-time password"
        >
            <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                    <InputOTPSlot key={idx} index={idx} />
                ))}
            </InputOTPGroup>
        </InputOTP>
    )
}

export default function AuthPage({ onAuthSuccess, initialEmail = "", initialNotice = "", initialMode = "login" }) {
    // Mode: 'login' | 'signup' | 'otp'
    const [mode, setMode] = useState(initialMode === "signup" ? "signup" : "login")

    // Form fields
    const [email, setEmail] = useState(initialEmail)
    const [password, setPassword] = useState("")
    const [showPassword, setShowPassword] = useState(false)
    const [showPasswordField, setShowPasswordField] = useState(!!initialEmail)

    // Flow states
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const [loginNotice, setLoginNotice] = useState(initialNotice)
    const [resetNotice, setResetNotice] = useState("")
    const [isSendingReset, setIsSendingReset] = useState(false)
    const [isSuccess, setIsSuccess] = useState(false)
    const [isGoogleLoading, setIsGoogleLoading] = useState(false)
    const loginPasswordInputRef = useRef(null)
    const signupPasswordInputRef = useRef(null)
    const emailInputRef = useRef(null)

    // Duplicate email check states
    const [isCheckingEmail, setIsCheckingEmail] = useState(false)
    const [emailExistsState, setEmailExistsState] = useState(null) // null | 'EXISTS' | 'UNVERIFIED'

    // OTP states
    const [otpCode, setOtpCode] = useState("")
    const [resendCountdown, setResendCountdown] = useState(0)

    // Network-aware states: classification drives the inline message and the
    // optional Retry action; refs guard against double submissions.
    const [authErrorInfo, setAuthErrorInfo] = useState(null)
    const [slowRequest, setSlowRequest] = useState(false)
    const [loginRetryCountdown, setLoginRetryCountdown] = useState(0)
    const loginSubmittingRef = useRef(false)
    const signupSubmittingRef = useRef(false)
    const otpSubmittingRef = useRef(false)
    const resendSubmittingRef = useRef(false)
    const resetSubmittingRef = useRef(false)

    // Password validation (min 8 characters)
    const rulesMet = PASSWORD_RULES.map((rule) => ({
        ...rule,
        met: rule.test(password),
    }))
    const hasSpaces = /\s/.test(password)
    const isPasswordValid = password.length >= 8 && !hasSpaces

    let strengthLabel = ""
    let strengthColor = "transparent"
    let barWidthPercent = 0

    if (password.length > 0) {
        if (password.length < 8) {
            strengthLabel = "Too short"
            strengthColor = "var(--color-accent)"
            barWidthPercent = Math.min(85, Math.round((password.length / 8) * 100))
        } else {
            strengthLabel = "Valid"
            strengthColor = "var(--color-success)"
            barWidthPercent = 100
        }
    }

    // Resend countdown timer
    useEffect(() => {
        if (resendCountdown <= 0) return
        const timer = setInterval(() => {
            setResendCountdown((prev) => (prev <= 1 ? 0 : prev - 1))
        }, 1000)
        return () => clearInterval(timer)
    }, [resendCountdown])

    const formatCooldown = (seconds) => {
        const mins = Math.floor(seconds / 60)
        const secs = seconds % 60
        return `${mins}:${secs.toString().padStart(2, "0")}`
    }

    // Once a request exceeds this duration, reassure the user instead of
    // leaving a bare spinner — slow connections are not failures.
    useEffect(() => {
        if (!loading) {
            setSlowRequest(false)
            return undefined
        }
        const timer = setTimeout(() => setSlowRequest(true), SLOW_REQUEST_AFTER_MS)
        return () => clearTimeout(timer)
    }, [loading])

    useEffect(() => {
        if (loginRetryCountdown <= 0) return undefined
        const timer = setInterval(() => {
            setLoginRetryCountdown((prev) => (prev <= 1 ? 0 : prev - 1))
        }, 1000)
        return () => clearInterval(timer)
    }, [loginRetryCountdown])

    const clearAuthError = () => {
        setError("")
        setAuthErrorInfo(null)
    }

    /** Translate any failure into one fixed, display-safe message. */
    const reportAuthError = (err) => {
        const info = classifyError(err, {
            online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
            isAuthEndpoint: true,
            isAuthenticatedRequest: false,
        })
        setError(info.message)
        setAuthErrorInfo(info)
        if (info.type === ErrorType.RATE_LIMITED && info.retryAfterMs > 0) {
            setLoginRetryCountdown(Math.ceil(info.retryAfterMs / 1000))
        }
        return info
    }

    // Process OAuth return parameters (from real Google OAuth callback redirect).
    // The server returns the JWT in the URL *fragment* (#...) so it never reaches
    // server logs; keep the legacy query-string path as a fallback.
    useEffect(() => {
        try {
            const hashParams = new URLSearchParams(
                window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash
            )
            const queryParams = new URLSearchParams(window.location.search)
            const token = hashParams.get('auth_token') || queryParams.get('auth_token') || queryParams.get('token')
            const authError = hashParams.get('auth_error') || queryParams.get('auth_error') || queryParams.get('error')
            const isNewGoogle = hashParams.get('is_new') === 'true' || queryParams.get('is_new') === 'true'
            const googleNameParam = hashParams.get('google_name')?.trim() || queryParams.get('google_name')?.trim() || null

            if (token) {
                setIsSuccess(true)
                setStoredToken(token)
                apiFetch('/api/auth/me', {
                    ...AUTH_REQUEST,
                    headers: { Authorization: `Bearer ${token}` },
                })
                    .then((data) => {
                        if (data.user) {
                            window.history.replaceState({}, document.title, window.location.pathname + window.location.search)
                            const resolvedGoogleName =
                                googleNameParam || data.user.displayName || data.user.name || null
                            onAuthSuccess({
                                ...data.user,
                                isNewGoogleUser: isNewGoogle && Boolean(resolvedGoogleName),
                                googleName: resolvedGoogleName,
                            })
                        } else {
                            throw new Error('Missing profile')
                        }
                    })
                    .catch((err) => {
                        // The URL token was genuinely unusable; discard only it.
                        clearStoredAuth()
                        setIsSuccess(false)
                        reportAuthError(err)
                    })
            } else if (authError) {
                // Never render a raw backend error string from the URL.
                setError(GOOGLE_SIGN_IN_ERROR)
                window.history.replaceState({}, document.title, window.location.pathname + window.location.search)
            }
        } catch {
            // ignore
        }
    }, [onAuthSuccess])

    const handleGoogleSignIn = () => {
        clearAuthError()
        setIsGoogleLoading(true)
        try {
            window.location.href = `${API_BASE_URL}/google`
        } catch {
            setIsGoogleLoading(false)
            setError("Could not connect to Google sign-in. Please try again.")
        }
    }

    // Duplicate email check for signup (on blur or before submit)
    const checkEmailAvailability = async (emailToCheck) => {
        const clean = emailToCheck.trim().toLowerCase()
        if (!clean || !EMAIL_REGEX.test(clean)) return null

        setIsCheckingEmail(true)
        setEmailExistsState(null)
        try {
            const data = await apiFetch('/api/auth/check-email', {
                ...AUTH_REQUEST,
                method: "POST",
                body: JSON.stringify({ email: clean }),
                dedupeKey: `check-email:${clean}`,
            })
            if (data.exists) {
                if (data.isUnverified || data.status === "UNVERIFIED") {
                    setEmailExistsState("UNVERIFIED")
                } else {
                    setEmailExistsState("EXISTS")
                    setShowPasswordField(true)
                    setTimeout(() => {
                        signupPasswordInputRef.current?.focus()
                    }, 250)
                }
                return false
            } else {
                setEmailExistsState(null)
                return true
            }
        } catch {
            return null
        } finally {
            setIsCheckingEmail(false)
        }
    }

    // Step 1: User enters email, clicks Continue (or presses Enter)
    const handleEmailContinue = async (e) => {
        if (e && e.preventDefault) e.preventDefault()
        clearAuthError()

        const cleanEmail = email.trim().toLowerCase()
        if (!cleanEmail) {
            setError("Please enter your email address.")
            return
        }
        if (!EMAIL_REGEX.test(cleanEmail)) {
            setError("Please enter a valid email address.")
            return
        }

        if (mode === "signup") {
            const isAvail = await checkEmailAvailability(cleanEmail)
            if (isAvail === true) {
                setShowPasswordField(true)
                setTimeout(() => {
                    signupPasswordInputRef.current?.focus()
                }, 250)
            }
        } else if (mode === "login") {
            setShowPasswordField(true)
            setTimeout(() => {
                loginPasswordInputRef.current?.focus()
            }, 250)
        }
    }

    // Switch view mode
    const handleSwitchMode = (newMode) => {
        setMode(newMode)
        setShowPasswordField(false)
        setPassword("")
        clearAuthError()
        setLoginRetryCountdown(0)
        setLoginNotice("")
        setResetNotice("")
        setEmailExistsState(null)
        setIsCheckingEmail(false)
        setIsSendingReset(false)
        setIsSuccess(false)
        setOtpCode("")
    }

    // Forgot Password Dispatch Flow
    const handleForgotPassword = async () => {
        if (isSendingReset || loading || resetSubmittingRef.current) return
        clearAuthError()
        setLoginNotice("")
        setResetNotice("")

        const cleanEmail = email.trim().toLowerCase()
        if (!cleanEmail) {
            setError("Please enter your email address to reset your password.")
            emailInputRef.current?.focus()
            return
        }
        if (!EMAIL_REGEX.test(cleanEmail)) {
            setError("Please enter a valid email address.")
            emailInputRef.current?.focus()
            return
        }

        resetSubmittingRef.current = true
        setIsSendingReset(true)
        try {
            await apiFetch('/api/auth/forgot-password', {
                ...AUTH_REQUEST,
                method: "POST",
                body: JSON.stringify({ email: cleanEmail }),
                dedupeKey: `forgot-password:${cleanEmail}`,
            })

            setResetNotice("Reset link sent to your registered email — check your inbox. Expires in 15 minutes.")
        } catch (err) {
            reportAuthError(err)
        } finally {
            resetSubmittingRef.current = false
            setIsSendingReset(false)
        }
    }

    // Resume verification for unverified account
    const handleResumeVerification = async () => {
        if (loading || isCheckingEmail || resendSubmittingRef.current) return
        clearAuthError()
        resendSubmittingRef.current = true
        setLoading(true)
        try {
            const cleanEmail = email.trim().toLowerCase()
            const data = await apiFetch('/api/auth/send-otp', {
                ...AUTH_REQUEST,
                method: "POST",
                body: JSON.stringify({ email: cleanEmail }),
                dedupeKey: `send-otp:${cleanEmail}`,
            })
            setMode("otp")
            setOtpCode("")
            setResendCountdown(data.cooldownSeconds || 30)
        } catch (err) {
            reportAuthError(err)
        } finally {
            resendSubmittingRef.current = false
            setLoading(false)
        }
    }

    // Handle Login Submit — network failures are classified, never shown raw.
    const handleLoginSubmit = async (e) => {
        e?.preventDefault?.()

        // Ref guard: React state updates are asynchronous, so two rapid clicks
        // would otherwise fire two authentication requests.
        if (loginSubmittingRef.current || loading || isSuccess) return

        clearAuthError()
        setLoginRetryCountdown(0)

        const cleanEmail = email.trim().toLowerCase()
        if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
            setError("Please enter a valid email address.")
            return
        }

        if (!password) {
            setError("Please enter your password.")
            return
        }

        loginSubmittingRef.current = true
        setLoading(true)
        try {
            const data = await apiFetch('/api/auth/login', {
                ...AUTH_REQUEST,
                method: "POST",
                body: JSON.stringify({ email: cleanEmail, password }),
                // Manual retry is the only retry for authentication: a
                // credential-bearing POST is never automatically replayed.
                dedupeKey: 'login-submit',
            })

            if (data.token) {
                setStoredToken(data.token)
            }

            setIsSuccess(true)
            setTimeout(() => {
                if (onAuthSuccess) {
                    onAuthSuccess(data.user)
                }
            }, 500)
        } catch (err) {
            reportAuthError(err)
        } finally {
            loginSubmittingRef.current = false
            setLoading(false)
        }
    }

    // Handle Sign Up Submit
    const handleSignUpSubmit = async (e) => {
        e?.preventDefault?.()
        if (signupSubmittingRef.current || loading || isSuccess) return
        clearAuthError()

        if (emailExistsState === "EXISTS") {
            setError("An account with this email already exists. Please sign in.")
            return
        }

        const cleanEmail = email.trim().toLowerCase()
        if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
            setError("Please enter a valid email address.")
            return
        }

        if (!password || !isPasswordValid) {
            setError(hasSpaces ? "Password cannot contain spaces." : "Password must be at least 8 characters long.")
            return
        }

        signupSubmittingRef.current = true
        setLoading(true)
        try {
            const isAvail = await checkEmailAvailability(cleanEmail)
            if (isAvail === false) return

            const data = await apiFetch('/api/auth/register', {
                ...AUTH_REQUEST,
                method: "POST",
                body: JSON.stringify({ email: cleanEmail }),
                dedupeKey: `register:${cleanEmail}`,
            })

            setMode("otp")
            setOtpCode("")
            setResendCountdown(data.cooldownSeconds || 30)
        } catch (err) {
            if (err.status === 409 || err.data?.code === "EMAIL_ALREADY_EXISTS") {
                setEmailExistsState(null)
                setMode("login")
                setLoginNotice("An account with this email already exists. Please sign in.")
                setPassword("")
                clearAuthError()
                setShowPasswordField(true)
                setTimeout(() => {
                    loginPasswordInputRef.current?.focus()
                }, 250)
                return
            }
            if (err.type === ErrorType.RATE_LIMITED && err.retryAfterMs > 0) {
                setResendCountdown(Math.ceil(err.retryAfterMs / 1000))
            }
            reportAuthError(err)
        } finally {
            signupSubmittingRef.current = false
            setLoading(false)
        }
    }

    // Handle OTP Verify
    const handleVerifyOtpSubmit = async (codeOverride) => {
        const codeToVerify = typeof codeOverride === "string" ? codeOverride : otpCode
        if (otpSubmittingRef.current || loading || isSuccess) return
        clearAuthError()

        if (!codeToVerify || codeToVerify.length < 6) {
            setError("Please enter the complete 6-digit verification code.")
            return
        }

        otpSubmittingRef.current = true
        setLoading(true)
        try {
            const data = await apiFetch('/api/auth/verify-otp', {
                ...AUTH_REQUEST,
                method: "POST",
                body: JSON.stringify({
                    email: email.trim().toLowerCase(),
                    otp: codeToVerify.trim(),
                    password: password || undefined,
                }),
                dedupeKey: `verify-otp:${codeToVerify}`,
            })

            setIsSuccess(true)
            if (data.token) {
                setStoredToken(data.token)
            }

            setTimeout(() => {
                if (onAuthSuccess) {
                    onAuthSuccess(data.user)
                }
            }, 600)
        } catch (err) {
            reportAuthError(err)
        } finally {
            otpSubmittingRef.current = false
            setLoading(false)
        }
    }

    // Handle Resend OTP Code
    const handleResendCode = async () => {
        if (resendCountdown > 0 || loading || resendSubmittingRef.current) return
        clearAuthError()
        resendSubmittingRef.current = true
        setLoading(true)
        try {
            const data = await apiFetch('/api/auth/send-otp', {
                ...AUTH_REQUEST,
                method: "POST",
                body: JSON.stringify({ email: email.trim().toLowerCase() }),
                dedupeKey: `send-otp:${email.trim().toLowerCase()}`,
            })
            setResendCountdown(data.cooldownSeconds || 30)
        } catch (err) {
            if (err.type === ErrorType.RATE_LIMITED && err.retryAfterMs > 0) {
                setResendCountdown(Math.ceil(err.retryAfterMs / 1000))
            }
            reportAuthError(err)
        } finally {
            resendSubmittingRef.current = false
            setLoading(false)
        }
    }

    return (
        <div className="apple-auth-stage">
            {/* Top Apple-Style Frosted Header */}
            <header className="apple-global-header">
                <div className="apple-header-inner">
                    <div className="apple-logo-lockup">
                        <TuxModel size={36} animate={false} interactive />
                        <span className="apple-brand-name">TUX TUTOR</span>
                    </div>
                    <div className="apple-header-badge">
                        <span className="apple-eyebrow">LINUX LEARNING PLATFORM</span>
                    </div>
                </div>
            </header>

            {/* Split Content Layout */}
            <main className="apple-auth-layout">
                {/* =========================================================
                    LEFT COLUMN (55%): Apple Brand Panel & Value Proposition
                   ========================================================= */}
                <section className="apple-brand-panel">
                    <div className="apple-brand-content">
                        <div className="apple-brand-hero">
                            <span className="apple-eyebrow">{"LEARN BY DOING \u00B7 FREE TO START"}</span>
                            
                            {/* Apple's Mixed-Weight Headline Trick */}
                            <h1 className="apple-display-headline">
                                <span className="headline-accent">Learn Linux.</span>{" "}
                                <span className="headline-rest">The right way.</span>
                            </h1>

                            <p className="apple-body-lead">
                                Hands-on labs, guided paths, and real terminal practice — from beginner to kernel contributor.
                            </p>
                        </div>

                        <ul className="apple-features-list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                            <li style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', marginBottom: '14px' }}>
                                <SquareChevronRight
                                    size={20}
                                    strokeWidth={2}
                                    className="apple-feature-icon"
                                    aria-hidden="true"
                                />
                                <div>
                                    <strong style={{ fontSize: '15px', color: 'var(--color-text-primary)', display: 'block' }}>
                                        Interactive terminal sandbox
                                    </strong>
                                    <span style={{ fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: '1.55' }}>
                                        A real Linux environment running directly in your browser. No installation, no setup — just open and start typing.
                                    </span>
                                </div>
                            </li>

                            <li style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', marginBottom: '14px' }}>
                                <SquareChevronRight
                                    size={20}
                                    strokeWidth={2}
                                    className="apple-feature-icon"
                                    aria-hidden="true"
                                />
                                <div>
                                    <strong style={{ fontSize: '15px', color: 'var(--color-text-primary)', display: 'block' }}>
                                        Learning paths from beginner to advanced
                                    </strong>
                                    <span style={{ fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: '1.55' }}>
                                        Clear progressions covering core commands, shell scripting, networking, and package management.
                                    </span>
                                </div>
                            </li>

                            <li style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', marginBottom: '14px' }}>
                                <SquareChevronRight
                                    size={20}
                                    strokeWidth={2}
                                    className="apple-feature-icon"
                                    aria-hidden="true"
                                />
                                <div>
                                    <strong style={{ fontSize: '15px', color: 'var(--color-text-primary)', display: 'block' }}>
                                        Project-based assessments
                                    </strong>
                                    <span style={{ fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: '1.55' }}>
                                        Solve real-world outages, configure servers, and build automated test suites to prove your skills.
                                    </span>
                                </div>
                            </li>
                        </ul>

                        {/* Apple-Style Terminal Preview Card (Monospace ONLY inside code block) */}
                        <div className="apple-terminal-card" aria-hidden="true">
                            <div className="apple-terminal-titlebar">
                                <div className="apple-terminal-dots">
                                    <span className="term-dot dot-red" />
                                    <span className="term-dot dot-yellow" />
                                    <span className="term-dot dot-green" />
                                </div>
                                <span className="apple-terminal-label">bash — lab-sandbox-01</span>
                            </div>
                            <pre className="apple-terminal-code">
                                <span className="t-prompt">$</span> tux lab start linux-fundamentals{'\n'}
                                <span className="t-success">[OK] Sandbox ready (kernel 6.8.0-tux-x86_64)</span>{'\n'}
                                <span className="t-prompt">$</span> uname -srmo{'\n'}
                                <span className="t-out">Linux 6.8.0-tux-x86_64 GNU/Linux</span>{'\n'}
                                <span className="t-prompt">$</span> <span className="t-cursor" />
                            </pre>
                        </div>


                    </div>
                </section>

                {/* =========================================================
                    RIGHT COLUMN (45%): Apple Store Auth Form Card
                   ========================================================= */}
                <section className="apple-auth-panel">
                    <div className="apple-card-wrapper">
                        <AnimatePresence mode="wait">
                            {mode === "login" && (
                                <motion.div
                                    key="login-form"
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1.0] }}
                                    className="apple-auth-card"
                                >
                                    <div className="apple-card-header">
                                        <span className="apple-eyebrow">WELCOME BACK</span>
                                        <h2 className="apple-card-title">Sign in to TUX TUTOR</h2>
                                    </div>

                                    {loginNotice && (
                                        <div className="apple-alert-box apple-alert-info" role="status">
                                            <Info size={16} strokeWidth={2} className="apple-alert-icon" style={{ flexShrink: 0 }} />
                                            <span>{loginNotice}</span>
                                        </div>
                                    )}

                                    {resetNotice && (
                                        <div className="apple-alert-box apple-alert-success" role="status">
                                            <Info size={16} strokeWidth={2} className="apple-alert-icon" aria-hidden="true" />
                                            <span>{resetNotice}</span>
                                        </div>
                                    )}

                                    {error && (
                                        <div className="apple-alert-box apple-alert-error" role="alert" style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-start' }}>
                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', width: '100%' }}>
                                                <AlertCircle size={16} strokeWidth={2} className="apple-alert-icon" style={{ marginTop: '2px' }} aria-hidden="true" />
                                                <span style={{ flex: 1 }}>{error}</span>
                                            </div>
                                            {Boolean(authErrorInfo?.oauthProvider) && (
                                                <RippleButton
                                                    type="button"
                                                    onClick={handleGoogleSignIn}
                                                    style={{
                                                        marginLeft: '26px',
                                                        background: 'none',
                                                        border: 'none',
                                                        padding: 0,
                                                        color: 'var(--color-accent)',
                                                        fontSize: '12.5px',
                                                        fontWeight: 600,
                                                        textDecoration: 'underline',
                                                        cursor: 'pointer',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '4px'
                                                    }}
                                                >
                                                    <span>Sign in with Google now</span>
                                                    <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                                                </RippleButton>
                                            )}
                                            {isRecoverable(authErrorInfo?.type) && (
                                                <RippleButton
                                                    type="button"
                                                    className="apple-link apple-caption"
                                                    disabled={loading || loginRetryCountdown > 0}
                                                    onClick={() => handleLoginSubmit()}
                                                >
                                                    <span>
                                                        {loginRetryCountdown > 0
                                                            ? `Retry in ${loginRetryCountdown}s`
                                                            : "Retry signing in"}
                                                    </span>
                                                    <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                                                </RippleButton>
                                            )}
                                        </div>
                                    )}

                                    <form onSubmit={!showPasswordField ? handleEmailContinue : handleLoginSubmit} className="apple-form-body" noValidate>
                                        <div className="apple-form-field">
                                            <label htmlFor="login-email" className="apple-label">
                                                Email
                                            </label>
                                            <div className="apple-input-container">
                                                <input
                                                    ref={emailInputRef}
                                                    id="login-email"
                                                    type="email"
                                                    value={email}
                                                    onChange={(e) => {
                                                        setEmail(e.target.value)
                                                        if (error) clearAuthError()
                                                        if (loginNotice) setLoginNotice("")
                                                    }}
                                                    onKeyDown={(e) => {
                                                        if (e.key === "Enter" && !showPasswordField) {
                                                            e.preventDefault()
                                                            handleEmailContinue(e)
                                                        }
                                                    }}
                                                    placeholder="you@example.com"
                                                    autoComplete="username"
                                                    required
                                                    className={`apple-input ${loginNotice ? "is-existing-account" : ""}`}
                                                    disabled={loading || isSuccess}
                                                />
                                            </div>
                                        </div>

                                        {/* Keep the password field mounted at all times: Chrome warns about
                                            accessibility when a password input is inserted into a live form. */}
                                        <motion.div
                                            className="apple-password-slide-wrap"
                                            initial={false}
                                            animate={{ opacity: showPasswordField ? 1 : 0, height: showPasswordField ? "auto" : 0 }}
                                            transition={{ duration: 0.32, ease: [0.25, 0.1, 0.25, 1.0] }}
                                            aria-hidden={!showPasswordField}
                                            inert={!showPasswordField ? true : undefined}
                                        >
                                                    <div className="apple-form-field" style={{ paddingTop: "2px" }}>
                                                        <div className="apple-label-row">
                                                            <label htmlFor="login-password" className="apple-label">
                                                                Password
                                                            </label>
                                                            <RippleButton
                                                                type="button"
                                                                onClick={handleForgotPassword}
                                                                disabled={isSendingReset || loading}
                                                                className="apple-link apple-caption"
                                                            >
                                                                {isSendingReset ? "Sending link..." : "Forgot password?"}
                                                            </RippleButton>
                                                        </div>
                                                        <div className="apple-input-container">
                                                            <input
                                                                ref={loginPasswordInputRef}
                                                                id="login-password"
                                                                type={showPassword ? "text" : "password"}
                                                                value={password}
                                                                onChange={(e) => {
                                                                    setPassword(e.target.value)
                                                                    if (error) clearAuthError()
                                                                }}
                                                                placeholder="Enter your password"
                                                                autoComplete="current-password"
                                                                required
                                                                className="apple-input has-toggle"
                                                                disabled={!showPasswordField || loading || isSuccess}
                                                                tabIndex={showPasswordField ? 0 : -1}
                                                            />
                                                            <RippleButton
                                                                type="button"
                                                                onClick={() => setShowPassword(!showPassword)}
                                                                useCssPosition className="apple-password-toggle"
                                                                aria-label={showPassword ? "Hide password" : "Show password"}
                                                            >
                                                                {showPassword ? (
                                                                    <EyeOff size={18} strokeWidth={2} />
                                                                ) : (
                                                                    <Eye size={18} strokeWidth={2} />
                                                                )}
                                                            </RippleButton>
                                                        </div>
                                                    </div>
                                        </motion.div>

                                        <RippleButton
                                            type="submit"
                                            disabled={loading || isSuccess}
                                            className="apple-btn-primary full-width"
                                        >
                                            {!showPasswordField ? (
                                                <>
                                                    <span>Continue</span>
                                                    <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
                                                </>
                                            ) : loading ? (
                                                <>
                                                    <Spinner size="sm" inherit />
                                                    <span>{slowRequest ? "Still signing in..." : "Signing in..."}</span>
                                                </>
                                            ) : isSuccess ? (
                                                <span>Redirecting...</span>
                                            ) : (
                                                "Sign In"
                                            )}
                                        </RippleButton>

                                        {loading && slowRequest && showPasswordField && (
                                            <p className="apple-caption" role="status" style={{ textAlign: 'center', margin: '8px 0 0' }}>
                                                This is taking a little longer than usual. Please keep this page open.
                                            </p>
                                        )}

                                        {/* Divider with "OR" */}
                                        <div className="apple-auth-divider" role="separator" aria-label="or">
                                            <span className="apple-auth-divider-line" />
                                            <span className="apple-auth-divider-text">OR</span>
                                            <span className="apple-auth-divider-line" />
                                        </div>

                                        {/* Continue with Google */}
                                        <RippleButton
                                            type="button"
                                            onClick={handleGoogleSignIn}
                                            disabled={loading || isSuccess || isGoogleLoading}
                                            className="apple-btn-google full-width"
                                            aria-label="Continue with Google"
                                        >
                                            {isGoogleLoading ? (
                                                <>
                                                    <Spinner size="sm" inherit />
                                                    <span>Connecting to Google...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <GoogleLogo size={18} />
                                                    <span>Continue with Google</span>
                                                </>
                                            )}
                                        </RippleButton>
                                    </form>

                                    <div className="apple-card-footer">
                                        <span className="apple-caption">Don’t have an account?</span>{" "}
                                        <RippleButton
                                            type="button"
                                            onClick={() => handleSwitchMode("signup")}
                                            className="apple-link apple-caption"
                                        >
                                            <span>Sign up for free</span>
                                            <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                                        </RippleButton>
                                    </div>
                                </motion.div>
                            )}

                            {mode === "signup" && (
                                <motion.div
                                    key="signup-form"
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1.0] }}
                                    className="apple-auth-card"
                                >
                                    <div className="apple-card-header">
                                        <span className="apple-eyebrow">GET STARTED</span>
                                        <h2 className="apple-card-title">Create your account</h2>
                                        <p className="apple-body" style={{ margin: "4px 0 0 0" }}>
                                            Start your Linux journey with hands-on practice.
                                        </p>
                                    </div>

                                    {error && (
                                        <div className="apple-alert-box apple-alert-error" role="alert" style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-start' }}>
                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', width: '100%' }}>
                                                <AlertCircle size={16} strokeWidth={2} className="apple-alert-icon" style={{ marginTop: '2px' }} aria-hidden="true" />
                                                <span style={{ flex: 1 }}>{error}</span>
                                            </div>
                                            {Boolean(authErrorInfo?.oauthProvider) && (
                                                <RippleButton
                                                    type="button"
                                                    onClick={handleGoogleSignIn}
                                                    style={{
                                                        marginLeft: '26px',
                                                        background: 'none',
                                                        border: 'none',
                                                        padding: 0,
                                                        color: 'var(--color-accent)',
                                                        fontSize: '12.5px',
                                                        fontWeight: 600,
                                                        textDecoration: 'underline',
                                                        cursor: 'pointer',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '4px'
                                                    }}
                                                >
                                                    <span>Sign in with Google now</span>
                                                    <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                                                </RippleButton>
                                            )}
                                        </div>
                                    )}

                                    {emailExistsState === "EXISTS" && (
                                        <p style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)', margin: '-6px 0 10px 2px', lineHeight: '1.5' }}>
                                            This email is already registered.{" "}
                                            <RippleButton
                                                type="button"
                                                onClick={() => {
                                                    setMode("login")
                                                    setShowPasswordField(true)
                                                    setPassword("")
                                                    clearAuthError()
                                                }}
                                                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--color-accent)', fontSize: '12.5px', fontWeight: 500, textDecoration: 'underline', textUnderlineOffset: '2px' }}
                                            >
                                                Sign in instead?
                                            </RippleButton>
                                        </p>
                                    )}



                                    {emailExistsState === "UNVERIFIED" && (
                                        <div className="apple-alert-box apple-alert-warning">
                                            <div className="apple-dup-text">
                                                <strong style={{ fontWeight: 600 }}>Verification pending</strong>
                                                <span className="apple-caption">This email has not finished verification yet.</span>
                                            </div>
                                            <RippleButton
                                                type="button"
                                                onClick={handleResumeVerification}
                                                className="apple-btn-primary apple-caption"
                                                style={{ padding: "6px 14px", height: "auto" }}
                                            >
                                                <span>Verify Now</span>
                                                <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                                            </RippleButton>
                                        </div>
                                    )}

                                    <form onSubmit={!showPasswordField ? handleEmailContinue : handleSignUpSubmit} className="apple-form-body" noValidate>
                                        <div className="apple-form-field">
                                            <label htmlFor="signup-email" className="apple-label">
                                                Email
                                            </label>
                                            <div className="apple-input-container">
                                                <input
                                                    ref={emailInputRef}
                                                    id="signup-email"
                                                    type="email"
                                                    value={email}
                                                    onChange={(e) => {
                                                        setEmail(e.target.value)
                                                        if (emailExistsState) setEmailExistsState(null)
                                                        if (error) clearAuthError()
                                                    }}
                                                    onKeyDown={(e) => {
                                                        if (e.key === "Enter" && !showPasswordField) {
                                                            e.preventDefault()
                                                            handleEmailContinue(e)
                                                        }
                                                    }}
                                                    placeholder="you@example.com"
                                                    autoComplete="username"
                                                    required
                                                    className={`apple-input ${isCheckingEmail ? "has-addon" : ""}`}
                                                    disabled={loading || isCheckingEmail}
                                                />
                                                {isCheckingEmail && (
                                                    <div className="apple-input-addon">
                                                        <Spinner size="xs" inherit />
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Keep the password field mounted at all times: Chrome warns about
                                            accessibility when a password input is inserted into a live form. */}
                                        <motion.div
                                            className="apple-password-slide-wrap"
                                            initial={false}
                                            animate={{ opacity: showPasswordField ? 1 : 0, height: showPasswordField ? "auto" : 0 }}
                                            transition={{ duration: 0.32, ease: [0.25, 0.1, 0.25, 1.0] }}
                                            aria-hidden={!showPasswordField}
                                            inert={!showPasswordField ? true : undefined}
                                        >
                                                    <div className="apple-form-field" style={{ paddingTop: "2px" }}>
                                                        <label htmlFor="signup-password" className="apple-label">
                                                            Password
                                                        </label>
                                                        <div className="apple-input-container">
                                                            <input
                                                                ref={signupPasswordInputRef}
                                                                id="signup-password"
                                                                type={showPassword ? "text" : "password"}
                                                                value={password}
                                                                onChange={(e) => {
                                                                    setPassword(e.target.value)
                                                                    if (error) clearAuthError()
                                                                }}
                                                                placeholder="Create a strong password"
                                                                autoComplete="new-password"
                                                                required
                                                                className="apple-input has-toggle"
                                                                disabled={!showPasswordField || loading}
                                                                tabIndex={showPasswordField ? 0 : -1}
                                                            />
                                                            <RippleButton
                                                                type="button"
                                                                onClick={() => setShowPassword(!showPassword)}
                                                                useCssPosition className="apple-password-toggle"
                                                                aria-label={showPassword ? "Hide password" : "Show password"}
                                                            >
                                                                {showPassword ? (
                                                                    <EyeOff size={18} strokeWidth={2} />
                                                                ) : (
                                                                    <Eye size={18} strokeWidth={2} />
                                                                )}
                                                            </RippleButton>
                                                        </div>

                                                        {/* Apple-Style Strength Indicator Bar */}
                                                        {password.length > 0 && (
                                                            <div className="apple-strength-section">
                                                                <div className="apple-strength-header">
                                                                    <span className="apple-caption">Security:</span>
                                                                    <span
                                                                        className="apple-eyebrow"
                                                                        style={{ color: strengthColor }}
                                                                    >
                                                                        {strengthLabel}
                                                                    </span>
                                                                </div>
                                                                <div className="apple-strength-track">
                                                                    <div
                                                                        className="apple-strength-fill"
                                                                        style={{
                                                                            width: `${barWidthPercent}%`,
                                                                            backgroundColor: strengthColor,
                                                                        }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Apple-Style Rule Checklist */}
                                                        {password.length > 0 && (
                                                            <div className="apple-rules-checklist">
                                                                {rulesMet.map((rule) => (
                                                                    <div
                                                                        key={rule.id}
                                                                        className={`apple-rule-row ${rule.met ? "is-met" : "is-unmet"}`}
                                                                    >
                                                                        <span className="apple-rule-icon">
                                                                            {rule.met ? (
                                                                                <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                                                                            ) : (
                                                                                <Circle size={10} strokeWidth={2} aria-hidden="true" />
                                                                            )}
                                                                        </span>
                                                                        <span className="apple-caption">{rule.label}</span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                        </motion.div>

                                        <RippleButton
                                            type="submit"
                                            disabled={loading || isCheckingEmail}
                                            className="apple-btn-primary full-width"
                                        >
                                            {!showPasswordField ? (
                                                isCheckingEmail ? (
                                                    <>
                                                        <Spinner size="sm" inherit />
                                                        <span>Checking email...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <span>Continue</span>
                                                        <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
                                                    </>
                                                )
                                            ) : loading ? (
                                                <>
                                                    <Spinner size="sm" inherit />
                                                    <span>Creating account...</span>
                                                </>
                                            ) : (
                                                "Create account"
                                            )}
                                        </RippleButton>

                                        {/* Divider with "OR" */}
                                        <div className="apple-auth-divider" role="separator" aria-label="or">
                                            <span className="apple-auth-divider-line" />
                                            <span className="apple-auth-divider-text">OR</span>
                                            <span className="apple-auth-divider-line" />
                                        </div>

                                        {/* Continue with Google */}
                                        <RippleButton
                                            type="button"
                                            onClick={handleGoogleSignIn}
                                            disabled={loading || isCheckingEmail || isGoogleLoading}
                                            className="apple-btn-google full-width"
                                            aria-label="Continue with Google"
                                        >
                                            {isGoogleLoading ? (
                                                <>
                                                    <Spinner size="sm" inherit />
                                                    <span>Connecting to Google...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <GoogleLogo size={18} />
                                                    <span>Continue with Google</span>
                                                </>
                                            )}
                                        </RippleButton>
                                    </form>

                                    <div className="apple-card-footer">
                                        <span className="apple-caption">Already have an account?</span>{" "}
                                        <RippleButton
                                            type="button"
                                            onClick={() => handleSwitchMode("login")}
                                            className="apple-link apple-caption"
                                        >
                                            <span>Sign in</span>
                                            <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                                        </RippleButton>
                                    </div>
                                </motion.div>
                            )}

                            {mode === "otp" && (
                                <motion.div
                                    key="otp-form"
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1.0] }}
                                    className="apple-auth-card"
                                >
                                    <div className="apple-card-header">
                                        <span className="apple-eyebrow">Verification Code</span>
                                        <h2 className="apple-card-title">Verify your email</h2>
                                        <p className="apple-body" style={{ margin: "4px 0 0 0" }}>
                                            We sent a 6-digit verification code to{" "}
                                            <strong style={{ color: "var(--color-text-primary)", fontWeight: 600 }}>{email}</strong>.
                                        </p>
                                    </div>

                                    {error && (
                                        <div className="apple-alert-box apple-alert-error" role="alert" style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-start' }}>
                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', width: '100%' }}>
                                                <AlertCircle size={16} strokeWidth={2} className="apple-alert-icon" style={{ marginTop: '2px' }} aria-hidden="true" />
                                                <span style={{ flex: 1 }}>{error}</span>
                                            </div>
                                            {Boolean(authErrorInfo?.oauthProvider) && (
                                                <RippleButton
                                                    type="button"
                                                    onClick={handleGoogleSignIn}
                                                    style={{
                                                        marginLeft: '26px',
                                                        background: 'none',
                                                        border: 'none',
                                                        padding: 0,
                                                        color: 'var(--color-accent)',
                                                        fontSize: '12.5px',
                                                        fontWeight: 600,
                                                        textDecoration: 'underline',
                                                        cursor: 'pointer',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '4px'
                                                    }}
                                                >
                                                    <span>Sign in with Google now</span>
                                                    <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                                                </RippleButton>
                                            )}
                                        </div>
                                    )}

                                    <div className="apple-form-body">
                                        <div className="apple-form-field">
                                            <label className="apple-label">
                                                Enter 6-digit code
                                            </label>
                                            <SixBoxOTP
                                                value={otpCode}
                                                onChange={(val) => {
                                                    setOtpCode(val)
                                                    if (error) clearAuthError()
                                                }}
                                                onComplete={(code) => handleVerifyOtpSubmit(code)}
                                                disabled={loading || isSuccess}
                                            />
                                        </div>

                                        <div className="apple-otp-actions">
                                            {resendCountdown > 0 ? (
                                                <span className="apple-caption">
                                                    Resend code in {formatCooldown(resendCountdown)}
                                                </span>
                                            ) : (
                                                <RippleButton
                                                    type="button"
                                                    onClick={handleResendCode}
                                                    disabled={loading || isSuccess}
                                                    className="apple-link apple-caption"
                                                >
                                                    <span>Resend verification code</span>
                                                    <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                                                </RippleButton>
                                            )}
                                        </div>

                                        <RippleButton
                                            type="button"
                                            onClick={() => handleVerifyOtpSubmit(otpCode)}
                                            disabled={loading || isSuccess || otpCode.length < 6}
                                            className="apple-btn-primary full-width"
                                        >
                                            {loading ? (
                                                <>
                                                    <Spinner size="sm" inherit />
                                                    <span>Verifying...</span>
                                                </>
                                            ) : isSuccess ? (
                                                <>
                                                    <span>Email verified</span>
                                                    <Check size={16} strokeWidth={2.2} aria-hidden="true" />
                                                </>
                                            ) : (
                                                "Verify email"
                                            )}
                                        </RippleButton>
                                    </div>

                                    <div className="apple-card-footer">
                                        <RippleButton
                                            type="button"
                                            onClick={() => handleSwitchMode("login")}
                                            className="apple-link apple-caption"
                                        >
                                            <ArrowLeft size={13} strokeWidth={2} aria-hidden="true" />
                                            <span>Back to sign in</span>
                                        </RippleButton>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </section>
            </main>



            {/* Apple Store-Style Scoped Styles */}
            <style>{`
                .apple-auth-stage {
                    min-height: 100vh;
                    height: 100vh;
                    max-height: 100vh;
                    width: 100%;
                    display: flex;
                    flex-direction: column;
                    background-color: var(--color-bg-base);
                    color: var(--color-text-primary);
                    font-family: var(--font-body);
                    overflow: hidden; /* No scrolling on desktop */
                }

                /* Apple Frosted Global Header */
                .apple-global-header {
                    flex-shrink: 0;
                    position: sticky;
                    top: 0;
                    z-index: 50;
                    background-color: var(--glass-bg);
                    backdrop-filter: var(--glass-blur);
                    -webkit-backdrop-filter: var(--glass-blur);
                    border-bottom: 1px solid var(--color-border-subtle);
                    padding: var(--space-3) var(--space-12);
                }

                .apple-header-inner {
                    width: 100%;
                    max-width: 100%;
                    margin: 0 auto;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                }

                .apple-logo-lockup {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }

                .apple-logo-img {
                    height: 32px;
                    width: auto;
                    object-fit: contain;
                    border-radius: 6px;
                }

                .apple-brand-name {
                    font-family: var(--font-display);
                    font-size: 15px;
                    font-weight: var(--weight-semibold);
                    letter-spacing: var(--tracking-snug);
                    color: var(--color-text-primary);
                    white-space: nowrap;
                }

                /* Main Split Layout — 50/50 Equal Halves */
                .apple-auth-layout {
                    flex: 1;
                    display: flex;
                    width: 100%;
                    max-width: 100%;
                    min-height: 0;
                    overflow: hidden;
                }

                /* =========================================================
                   LEFT COLUMN (50% Half Division): Brand Panel
                   ========================================================= */
                .apple-brand-panel {
                    flex: 0 0 50%;
                    max-width: 50%;
                    padding: var(--space-5) var(--space-10);
                    display: flex;
                    flex-direction: column;
                    justify-content: center;
                    align-items: center;
                    border-right: 1px solid var(--color-border-subtle);
                    overflow: hidden;
                }

                .apple-brand-content {
                    display: flex;
                    flex-direction: column;
                    gap: var(--space-3);
                    max-width: 560px;
                    width: 100%;
                }

                .apple-brand-hero {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                }

                /* Display Heading with Apple Mixed-Weight Trick */
                .apple-display-headline {
                    font-family: var(--font-display) !important;
                    font-size: clamp(26px, 2.7vw, 38px) !important;
                    line-height: 1.15 !important;
                    letter-spacing: var(--tracking-display) !important;
                    margin: 0 !important;
                    white-space: nowrap !important;
                }

                .apple-display-headline span {
                    font-size: inherit !important;
                    line-height: inherit !important;
                    letter-spacing: inherit !important;
                    display: inline !important;
                }

                .headline-accent {
                    color: var(--color-accent) !important; /* Crimson Red */
                    font-weight: var(--weight-semibold) !important;
                }

                .headline-rest {
                    color: var(--color-text-primary) !important;
                    font-weight: var(--weight-semibold) !important; /* Crisp bold matching design */
                }

                .apple-body-lead {
                    font-family: var(--font-body);
                    font-size: 15px;
                    font-weight: 400;
                    line-height: 1.5;
                    letter-spacing: 0;
                    color: var(--color-text-secondary);
                    margin: 2px 0 0 0;
                }

                /* Features List */
                .apple-features-list {
                    list-style: none;
                    padding: 0;
                    margin: 0;
                    display: flex;
                    flex-direction: column;
                }

                .apple-feature-icon {
                    color: var(--color-accent);
                    flex-shrink: 0;
                    margin-top: 2px;
                }

                /* Terminal Preview Card */
                .apple-terminal-card {
                    background-color: #1D1D1F;
                    border: 1px solid rgba(255, 255, 255, 0.10);
                    border-radius: var(--radius-lg);
                    overflow: hidden;
                    box-shadow: var(--shadow-md);
                    margin-top: 6px;
                }

                .apple-terminal-titlebar {
                    background-color: #2C2C2E;
                    padding: var(--space-2) var(--space-3);
                    display: flex;
                    align-items: center;
                    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
                }

                .apple-terminal-dots {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }

                .term-dot {
                    width: 9px;
                    height: 9px;
                    border-radius: 50%;
                }

                .dot-red { background-color: #FF5F56; }
                .dot-yellow { background-color: #FFBD2E; }
                .dot-green { background-color: #27C93F; }

                .apple-terminal-label {
                    margin-left: auto;
                    font-family: var(--font-mono);
                    font-size: 11px;
                    color: var(--color-text-muted);
                }

                .apple-terminal-code {
                    margin: 0;
                    padding: 12px 16px;
                    font-family: var(--font-mono); /* Strictly for terminal code blocks */
                    font-size: 12.5px;
                    line-height: 1.55;
                    color: var(--color-text-inverse);
                    background: transparent;
                    white-space: pre;
                    overflow-x: auto;
                }

                .t-prompt {
                    color: var(--color-accent-on-dark);
                    margin-right: 6px;
                    font-weight: var(--weight-semibold);
                }

                .t-success { color: #34C759; }
                .t-out { color: #E5E5EA; }

                .t-cursor {
                    display: inline-block;
                    width: 7px;
                    height: 13px;
                    background-color: var(--color-accent-on-dark);
                    vertical-align: middle;
                    animation: apple-blink 1s infinite;
                }

                @keyframes apple-blink {
                    0%, 49% { opacity: 1; }
                    50%, 100% { opacity: 0; }
                }



                /* =========================================================
                   RIGHT COLUMN (50% Half Division): Auth Panel
                   ========================================================= */
                .apple-auth-panel {
                    flex: 0 0 50%;
                    max-width: 50%;
                    padding: var(--space-6) var(--space-12);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    overflow: hidden;
                }

                .apple-card-wrapper {
                    width: 100%;
                    max-width: 480px;
                }

                .apple-auth-card {
                    background-color: var(--color-bg-surface);
                    border: 1px solid var(--color-border-subtle);
                    border-radius: var(--radius-xl);
                    padding: var(--space-8) var(--space-10);
                    box-shadow: var(--shadow-md);
                }

                .apple-card-header {
                    margin-bottom: var(--space-4);
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }

                .apple-card-title {
                    font-family: var(--font-display);
                    font-size: 26px;
                    font-weight: var(--weight-semibold);
                    letter-spacing: var(--tracking-h2);
                    line-height: 1.2;
                    color: var(--color-text-primary);
                    margin: 0;
                }

                button.apple-link,
                .apple-link {
                    color: var(--color-accent) !important;
                    text-decoration: none !important;
                    font-family: var(--font-body) !important;
                    background: transparent !important;
                    border: none !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    cursor: pointer !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    gap: 4px !important;
                    vertical-align: baseline !important;
                    font-weight: 400 !important;
                    transition: opacity 0.2s var(--ease-apple) !important;
                }

                button.apple-link:hover,
                .apple-link:hover {
                    opacity: 0.8 !important;
                }

                /* Form Layout */
                .apple-form-body {
                    display: flex;
                    flex-direction: column;
                    gap: var(--space-3);
                }

                .apple-form-field {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                }

                .apple-password-slide-wrap {
                    overflow: hidden;
                    display: flex;
                    flex-direction: column;
                }

                .apple-label {
                    font-family: var(--font-body);
                    font-size: var(--text-sm);
                    font-weight: var(--weight-semibold);
                    color: var(--color-text-primary);
                    text-transform: none;
                }

                .apple-label-row {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                }

                .apple-input-container {
                    position: relative;
                    width: 100%;
                }

                .apple-input {
                    width: 100%;
                    height: 44px;
                    background-color: var(--color-bg-surface);
                    border: 1px solid var(--color-border-strong);
                    border-radius: var(--radius-input);
                    padding: 0 var(--space-4);
                    font-family: var(--font-body);
                    font-size: 15px;
                    font-weight: var(--weight-regular);
                    color: var(--color-text-primary);
                    outline: none;
                    transition: border-color var(--duration-fast) var(--ease-apple), box-shadow var(--duration-fast) var(--ease-apple);
                }

                .apple-input::placeholder {
                    color: var(--color-text-muted);
                    opacity: 1;
                    font-size: 14px;
                }

                .apple-input:focus {
                    border-color: var(--color-border-focus);
                    box-shadow: var(--shadow-focus);
                }

                .apple-input.has-toggle {
                    padding-right: 56px;
                }

                .apple-input.has-addon {
                    padding-right: 42px;
                }

                .apple-password-toggle {
                    position: absolute;
                    right: 10px;
                    top: 50%;
                    /* Motion writes an inline transform on ripple buttons, so
                       use the independent translate property for centering. */
                    translate: 0 -50%;
                    background: transparent;
                    border: none;
                    border-radius: var(--radius-sm);
                    cursor: pointer;
                    color: var(--color-text-secondary);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    min-width: 38px;
                    min-height: 38px;
                    padding: 8px;
                    transition: color var(--duration-fast) var(--ease-apple);
                }

                .apple-password-toggle:hover {
                    color: var(--color-text-primary);
                }

                .apple-password-toggle:focus-visible {
                    outline: none;
                    color: var(--color-text-primary);
                    box-shadow: 0 0 0 3px var(--color-accent-glow);
                }

                .apple-input-addon {
                    position: absolute;
                    right: 14px;
                    top: 50%;
                    transform: translateY(-50%);
                    display: flex;
                    align-items: center;
                }

                /* Strength Bar */
                .apple-strength-section {
                    margin-top: 4px;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }

                .apple-strength-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                }

                .apple-strength-track {
                    width: 100%;
                    height: 4px;
                    background-color: var(--color-track);
                    border-radius: var(--radius-pill);
                    overflow: hidden;
                }

                .apple-strength-fill {
                    height: 100%;
                    border-radius: var(--radius-pill);
                    transition: width var(--duration-normal) var(--ease-apple), background-color var(--duration-normal) var(--ease-apple);
                }

                .apple-rules-checklist {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 3px var(--space-3);
                    margin-top: var(--space-1);
                    padding: var(--space-1) var(--space-3);
                    background-color: var(--color-bg-elevated);
                    border: 1px solid var(--color-border-subtle);
                    border-radius: var(--radius-md);
                }

                .apple-rule-row {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }

                .apple-rule-row.is-met {
                    color: var(--color-text-primary);
                }

                .apple-rule-row.is-unmet {
                    color: var(--color-text-muted);
                }

                .apple-rule-icon {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 11px;
                    font-weight: var(--weight-semibold);
                }

                .apple-rule-row.is-met .apple-rule-icon {
                    color: var(--color-accent);
                }

                /* Eyebrows — ALL uppercase, bold, Crimson Red */
                .apple-eyebrow {
                    font-family: var(--font-body) !important;
                    font-size: 11px !important;
                    font-weight: var(--weight-semibold) !important;
                    letter-spacing: var(--tracking-eyebrow) !important;
                    text-transform: uppercase !important;
                    color: var(--color-accent) !important;
                    display: inline-block !important;
                }

                .apple-header-badge .apple-eyebrow {
                    color: var(--color-accent) !important;
                }

                /* Primary Buttons — Solid Crimson Red pill */
                button.apple-btn-primary,
                .apple-btn-primary {
                    background-color: var(--color-accent) !important;
                    color: var(--color-on-accent) !important;
                    border: 1px solid transparent !important;
                    border-radius: var(--radius-pill) !important;
                    height: 48px !important;
                    padding: 0 var(--space-6) !important;
                    font-family: var(--font-body) !important;
                    font-size: var(--text-base) !important;
                    font-weight: var(--weight-semibold) !important;
                    letter-spacing: var(--tracking-snug) !important;
                    cursor: pointer !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    gap: var(--space-2) !important;
                    text-decoration: none !important;
                    box-sizing: border-box !important;
                    transition:
                        background-color var(--duration-fast) var(--ease-apple),
                        box-shadow var(--duration-fast) var(--ease-apple),
                        transform var(--duration-fast) var(--ease-apple) !important;
                }

                button.apple-btn-primary:hover:not(:disabled),
                .apple-btn-primary:hover:not(:disabled) {
                    background-color: var(--color-accent-hover) !important;
                    transform: scale(1.01);
                }

                button.apple-btn-primary:active:not(:disabled),
                .apple-btn-primary:active:not(:disabled) {
                    background-color: var(--color-accent-active) !important;
                    transform: scale(0.99);
                }

                button.apple-btn-primary:focus-visible,
                .apple-btn-primary:focus-visible {
                    outline: none !important;
                    box-shadow: var(--shadow-focus) !important;
                }

                button.apple-btn-primary:disabled,
                .apple-btn-primary:disabled {
                    opacity: 0.5 !important;
                    cursor: not-allowed !important;
                }

                /* Buttons */
                .full-width {
                    width: 100% !important;
                    height: 48px !important;
                    font-size: 16px !important;
                    font-weight: 600 !important;
                }

                /* OR Divider */
                .apple-auth-divider {
                    display: flex;
                    align-items: center;
                    margin: 14px 0 12px;
                    gap: 12px;
                }

                .apple-auth-divider-line {
                    flex: 1;
                    height: 1px;
                    background-color: var(--color-border-subtle);
                    opacity: 0.8;
                }

                .apple-auth-divider-text {
                    font-size: 11px;
                    font-weight: var(--weight-semibold);
                    color: var(--color-text-muted);
                    letter-spacing: var(--tracking-eyebrow);
                    text-transform: uppercase;
                }

                /* Google OAuth Button */
                button.apple-btn-google,
                .apple-btn-google {
                    background-color: var(--color-bg-surface) !important;
                    color: var(--color-text-primary) !important;
                    border: 1px solid var(--color-border-strong) !important;
                    border-radius: var(--radius-pill) !important;
                    height: 48px !important;
                    padding: 0 var(--space-6) !important;
                    font-family: var(--font-body) !important;
                    font-size: 15px !important;
                    font-weight: var(--weight-medium) !important;
                    letter-spacing: var(--tracking-snug) !important;
                    cursor: pointer !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    gap: var(--space-2) !important;
                    text-decoration: none !important;
                    box-sizing: border-box !important;
                    width: 100% !important;
                    transition:
                        background-color var(--duration-fast) var(--ease-apple),
                        border-color var(--duration-fast) var(--ease-apple),
                        box-shadow var(--duration-fast) var(--ease-apple) !important;
                    box-shadow: var(--shadow-xs) !important;
                }

                button.apple-btn-google:hover:not(:disabled),
                .apple-btn-google:hover:not(:disabled) {
                    background-color: var(--color-bg-elevated) !important;
                    border-color: var(--color-border-hover) !important;
                    box-shadow: var(--shadow-sm) !important;
                }

                button.apple-btn-google:active:not(:disabled),
                .apple-btn-google:active:not(:disabled) {
                    background-color: var(--color-bg-tertiary) !important;
                    transform: scale(0.99) !important;
                }

                button.apple-btn-google:disabled,
                .apple-btn-google:disabled {
                    opacity: 0.65 !important;
                    cursor: not-allowed !important;
                }

                /* Modal styles */
                .apple-modal-overlay {
                    position: fixed;
                    inset: 0;
                    background-color: rgba(0, 0, 0, 0.28);
                    -webkit-backdrop-filter: blur(8px);
                    backdrop-filter: blur(8px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 1000;
                    padding: var(--space-4);
                }

                .apple-modal-window {
                    background-color: var(--color-bg-surface);
                    border: 1px solid var(--color-border-subtle);
                    border-radius: var(--radius-2xl);
                    width: 100%;
                    max-width: 440px;
                    padding: var(--space-6);
                    box-shadow: var(--shadow-lg);
                }

                .apple-card-footer {
                    margin-top: var(--space-4);
                    text-align: center;
                    font-size: 14.5px;
                }

                .apple-card-footer .apple-caption,
                .apple-card-footer .apple-link {
                    font-size: 14.5px;
                }

                /* Alerts */
                .apple-alert-box {
                    display: flex;
                    align-items: center;
                    gap: var(--space-2);
                    padding: var(--space-2) var(--space-3);
                    border-radius: var(--radius-md);
                    font-size: var(--text-sm);
                    margin-bottom: var(--space-3);
                    line-height: var(--leading-normal);
                }

                .apple-alert-error {
                    background-color: var(--color-accent-tint);
                    border: 1px solid var(--color-accent-border);
                    color: var(--color-accent);
                }

                .apple-alert-info {
                    background-color: var(--color-accent-tint);
                    border: 1px solid var(--color-accent-border);
                    color: var(--color-accent);
                    font-weight: 400;
                }

                .apple-alert-success {
                    background-color: var(--color-success-muted);
                    border: 1px solid var(--color-success-border);
                    color: var(--color-success);
                    font-weight: 400;
                }

                .apple-input.is-existing-account {
                    border-color: var(--color-error);
                    box-shadow: 0 0 0 1px var(--color-error-muted);
                }

                .apple-alert-warning {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    background-color: var(--color-accent-tint);
                    border: 1px solid var(--color-accent-border);
                    color: var(--color-text-primary);
                }

                .apple-dup-text {
                    display: flex;
                    flex-direction: column;
                    gap: 1px;
                }

                .apple-alert-icon {
                    flex-shrink: 0;
                    color: var(--color-accent);
                }

                .apple-alert-success .apple-alert-icon {
                    color: var(--color-success);
                }

                /* OTP Grid */
                .otp-six-grid {
                    display: grid;
                    grid-template-columns: repeat(6, 1fr);
                    gap: 7px;
                    width: 100%;
                }

                .otp-single-box {
                    width: 100%;
                    height: 48px;
                    background-color: var(--color-bg-surface);
                    border: 1px solid var(--color-border-strong);
                    border-radius: var(--radius-input);
                    color: var(--color-text-primary);
                    font-family: var(--font-body);
                    font-size: 19px;
                    font-weight: var(--weight-semibold);
                    text-align: center;
                    outline: none;
                    transition: border-color var(--duration-fast) var(--ease-apple), box-shadow var(--duration-fast) var(--ease-apple);
                }

                .otp-single-box:focus {
                    border-color: var(--color-border-focus);
                    box-shadow: var(--shadow-focus);
                }

                .apple-otp-actions {
                    display: flex;
                    justify-content: center;
                    margin: 4px 0 10px 0;
                }

                /* Responsive Breakpoints */
                @media (max-width: 960px) {
                    .apple-global-header {
                        padding: var(--space-3) var(--space-4);
                    }
                    .apple-header-badge,
                    .apple-header-badge .apple-eyebrow {
                        white-space: nowrap;
                    }
                    .apple-header-badge .apple-eyebrow {
                        font-size: 10px;
                        letter-spacing: 0.06em;
                    }
                    .apple-display-headline {
                        white-space: normal !important;
                    }
                    .apple-auth-stage {
                        height: auto;
                        min-height: 100vh;
                        overflow-y: auto;
                    }
                    .apple-auth-layout {
                        flex-direction: column;
                        overflow: visible;
                    }
                    .apple-brand-panel {
                        flex: none;
                        max-width: 100%;
                        width: 100%;
                        padding: 32px 20px;
                        border-right: none;
                        border-bottom: 1px solid var(--color-border-subtle);
                        overflow: visible;
                    }
                    .apple-auth-panel {
                        flex: none;
                        max-width: 100%;
                        width: 100%;
                        padding: 32px 16px;
                        overflow: visible;
                    }
                    .apple-terminal-card {
                        display: none;
                    }
                }

                @media (max-width: 480px) {
                    .apple-auth-card {
                        padding: 20px 16px;
                    }
                    .apple-rules-checklist {
                        grid-template-columns: 1fr;
                    }
                }
            `}</style>
        </div>
    )
}
