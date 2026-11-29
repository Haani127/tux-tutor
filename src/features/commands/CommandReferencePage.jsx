import RippleButton from '../../components/ui/RippleButton';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  Code2,
  Copy,
  FileText,
  FolderTree,
  Search,
  ShieldCheck,
  Terminal,
  Wifi,
  X,
} from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import Badge from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import SegmentedControl from '../../components/ui/SegmentedControl';
import Skeleton from '../../components/ui/Skeleton';
import { useUserProgress } from '../../context/userProgressStore';
import { CATEGORIES, COMMANDS, CATEGORY_LABELS } from './commandData';
import { findRelatedMissions, searchCommands } from './commandSearch';
import styles from './CommandReferencePage.module.css';

const CATEGORY_ICONS = {
  'file-management': FolderTree,
  'text-processing': FileText,
  permissions: ShieldCheck,
  networking: Wifi,
  processes: Activity,
  'shell-scripting': Code2,
};

const MISSION_TONES = {
  completed: 'success',
  current: 'accent',
  available: 'outline',
  locked: 'neutral',
};

function missionStatusLabel(status) {
  if (status === 'completed') return 'Completed';
  if (status === 'current') return 'Up next';
  if (status === 'locked') return 'Locked';
  return 'Available';
}

function CommandDetail({ command, worlds, progressLoading }) {
  const [copiedIndex, setCopiedIndex] = useState(-1);
  const related = useMemo(() => findRelatedMissions(command, worlds), [command, worlds]);
  const CategoryIcon = CATEGORY_ICONS[command.category] ?? Terminal;

  const copyExample = async (value, index) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex((prev) => (prev === index ? -1 : prev)), 1600);
    } catch {
      // Clipboard may be unavailable in a non-secure context — ignore.
    }
  };

  return (
    <Card padding="lg" className={styles.detail} data-testid="command-detail">
      <div className={styles.detailHead}>
        <div className={styles.detailTitleRow}>
          <h2 className={styles.commandName}>{command.name}</h2>
          <Badge tone="accent" icon={CategoryIcon}>{CATEGORY_LABELS[command.category]}</Badge>
        </div>
        <p className={styles.description}>{command.description}</p>
      </div>

      <section className={styles.section} aria-labelledby="command-syntax-title">
        <h3 id="command-syntax-title" className={styles.sectionTitle}>Syntax</h3>
        <div className={styles.codeBlock}>
          <span className={styles.prompt} aria-hidden="true">$</span>
          <code>{command.syntax}</code>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="command-flags-title">
        <h3 id="command-flags-title" className={styles.sectionTitle}>Commonly used flags</h3>
        {command.flags.length ? (
          <dl className={styles.flagList}>
            {command.flags.map((flag) => (
              <div className={styles.flagRow} key={flag.flag}>
                <dt><code className={styles.flag}>{flag.flag}</code></dt>
                <dd>{flag.description}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className={styles.muted}>This command has no commonly used flags.</p>
        )}
      </section>

      <section className={styles.section} aria-labelledby="command-examples-title">
        <h3 id="command-examples-title" className={styles.sectionTitle}>Examples</h3>
        <div className={styles.examples}>
          {command.examples.map((example, index) => (
            <div className={styles.example} key={example.command}>
              <div className={styles.exampleCodeRow}>
                <code className={styles.exampleCode}>{example.command}</code>
                <RippleButton
                  type="button"
                  className={styles.copyButton}
                  onClick={() => copyExample(example.command, index)}
                  aria-label={copiedIndex === index ? 'Copied' : `Copy example: ${example.command}`}
                >
                  {copiedIndex === index ? <Check size={14} /> : <Copy size={14} />}
                </RippleButton>
              </div>
              <p className={styles.exampleNote}>{example.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="command-usecases-title">
        <h3 id="command-usecases-title" className={styles.sectionTitle}>Real-world use cases</h3>
        <ul className={styles.useCases}>
          {command.useCases.map((useCase) => (
            <li key={useCase}><Check size={14} aria-hidden="true" />{useCase}</li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="command-missions-title">
        <h3 id="command-missions-title" className={styles.sectionTitle}>Related missions</h3>
        {progressLoading && worlds.length === 0 ? (
          <div className={styles.missionSkeletons} role="status" aria-label="Loading related missions">
            <Skeleton width="100%" height={52} radius={12} />
          </div>
        ) : related.length ? (
          <div className={styles.missions} data-testid="related-missions">
            {related.map((mission) => (
              <Link className={styles.missionLink} to={`/missions/${mission.id}`} key={mission.id}>
                <span className={styles.missionIcon}><BookOpen size={15} aria-hidden="true" /></span>
                <span className={styles.missionText}>
                  <strong>{mission.title}</strong>
                  <small>{mission.worldName}</small>
                </span>
                <Badge tone={MISSION_TONES[mission.status] ?? 'neutral'}>{missionStatusLabel(mission.status)}</Badge>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            ))}
          </div>
        ) : (
          <p className={styles.muted}>No mission uses this command yet. Explore the learning path to find one.</p>
        )}
      </section>
    </Card>
  );
}

/**
 * CommandReferencePage — searchable, curriculum-aware Linux command library.
 * Protected by the existing route tree and rendered inside the shared AppShell.
 */
export default function CommandReferencePage() {
  const progress = useUserProgress();
  const worlds = progress?.worlds ?? [];
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedName, setSelectedName] = useState(COMMANDS[0].name);

  const results = useMemo(() => searchCommands(query, category), [query, category]);
  // Falling back to the first result keeps the detail pane in sync with the
  // active search/category without an extra render-pass effect.
  const selected = results.find((command) => command.name === selectedName) ?? results[0] ?? null;

  return (
    <AppShell>
      <main className={styles.page}>
        <header className={styles.header}>
          <span className={styles.eyebrow}>REFERENCE LIBRARY</span>
          <h1>Linux command reference</h1>
          <p>Search commands, learn their syntax and flags, then practice them in a mission.</p>
        </header>

        <Card padding="lg" className={styles.toolbar}>
          <div className={styles.searchRow}>
            <div className={styles.searchWrap} role="search">
              <Search size={18} className={styles.searchIcon} aria-hidden="true" />
              <input
                type="search"
                className={styles.searchInput}
                placeholder="Search commands, keywords, or topics…"
                aria-label="Search commands"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                data-testid="command-search"
              />
              {query ? (
                <RippleButton type="button" className={styles.clearButton} aria-label="Clear search" onClick={() => setQuery('')}>
                  <X size={16} />
                </RippleButton>
              ) : null}
            </div>
            <span className={styles.resultCount} data-testid="command-count">
              {results.length} command{results.length === 1 ? '' : 's'}
            </span>
          </div>

          <SegmentedControl
            options={CATEGORIES.map((item) => ({ value: item.id, label: item.label }))}
            value={category}
            onChange={setCategory}
            ariaLabel="Browse command categories"
            className={styles.categories}
          />
        </Card>

        <div className={styles.layout}>
          <section className={styles.listPane} aria-label="Command list">
            <div className={styles.listHeading}>Commands <span>{results.length}</span></div>
            {results.length ? (
              <div className={styles.list}>
                {results.map((command) => {
                  const Icon = CATEGORY_ICONS[command.category] ?? Terminal;
                  const active = selected?.name === command.name;
                  return (
                    <RippleButton
                      key={command.name}
                      type="button"
                      className={`${styles.listItem} ${active ? styles.listItemActive : ''}`}
                      onClick={() => setSelectedName(command.name)}
                      aria-pressed={active}
                      data-testid={`command-item-${command.name}`}
                    >
                      <span className={styles.listIcon}><Icon size={17} aria-hidden="true" /></span>
                      <span className={styles.listText}>
                        <span className={styles.listName}>{command.name}</span>
                        <span className={styles.listDescription}>{command.description}</span>
                      </span>
                      <ChevronRight size={15} className={styles.listChevron} aria-hidden="true" />
                    </RippleButton>
                  );
                })}
              </div>
            ) : (
              <div className={styles.emptyList}>
                <Search size={22} aria-hidden="true" />
                <p>No commands match “{query}”.</p>
                <RippleButton
                  type="button"
                  className={styles.resetButton}
                  onClick={() => { setQuery(''); setCategory('all'); }}
                >
                  Show all commands
                </RippleButton>
              </div>
            )}
          </section>

          <section className={styles.detailPane} aria-label="Command details">
            {selected ? (
              <CommandDetail command={selected} worlds={worlds} progressLoading={progress?.loading} />
            ) : (
              <Card padding="lg" className={styles.emptyDetail}>
                <Terminal size={28} aria-hidden="true" />
                <h2>Select a command</h2>
                <p>Choose a command to see its syntax, flags, examples, use cases and related missions.</p>
              </Card>
            )}
          </section>
        </div>
      </main>
    </AppShell>
  );
}
