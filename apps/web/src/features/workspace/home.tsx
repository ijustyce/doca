import { splitTitleIcon } from "@web/shared/utils/resource-title.js";
import { PluginSlot } from "@web/plugins/extensions.js";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  File,
  Mail,
  CalendarDays,
  MessageSquare,
  CheckSquare,
  Clock3,
  FolderOpen,
} from "lucide-react";
import { Solar } from "lunar-javascript";
import { api } from "@web/shared/api.js";
import { useI18n } from "@web/shared/i18n.js";
import { bilingualLocale, htmlLang } from "@doca/i18n";
import { CollectionAction } from "@web/features/discovery/collection-action.js";
import { listTime } from "@web/shared/utils/list-time.js";
import type { WorkspaceActivityPage } from "@core/modules/workspace/plugin-activity.js";
import { FileIcon } from "@web/features/documents/document-controls.js";
import { Dialog } from "@web/features/documents/dialogs.js";
import { PerpetualCalendar } from "@web/features/workspace/perpetual-calendar.js";
import "./home.css";

const activityIcons = {
  file: File,
  mail: Mail,
  calendar: CalendarDays,
  message: MessageSquare,
  task: CheckSquare,
  book: BookOpen,
  folder: FolderOpen,
};

const formatLabels = {
  rich_text: "shell.type.rich",
  spreadsheet: "shell.type.sheet",
  presentation: "shell.type.slides",
  markdown: "shell.type.markdown",
  canvas: "shell.type.canvas",
} as const;
type Overview = {
  ownedDocuments: number;
  libraries: number;
  todos: {
    kind: string;
    status: string;
    more: boolean;
    items: { id: string; title: string; updatedAt: string; href: string }[];
  }[];
};
export function WorkspaceHome({ name }: { name: string }) {
  const { t, locale } = useI18n();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [recent, setRecent] = useState<WorkspaceActivityPage | null>(null);
  const [sources, setSources] = useState<WorkspaceActivityPage["sources"]>([]);
  const [kind, setKind] = useState("");
  const [pages, setPages] = useState<(string | null)[]>([null]);
  const cursor = pages[pages.length - 1];
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [overviewError, setOverviewError] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const dateText = useMemo(() => {
    const now = new Date();
    const lunar = Solar.fromDate(now).getLunar();
    return [
      now.toLocaleDateString(htmlLang(locale), {
        month: "long",
        day: "numeric",
      }),
      now.toLocaleDateString(htmlLang(locale), { weekday: "long" }),
      `${lunar.getYearInGanZhi()}年${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    ].join(" · ");
  }, [locale]);
  useEffect(() => {
    let active = true;
    setOverviewError("");
    void api<Overview>("/workspace/overview")
      .then((x) => {
        if (active) setOverview(x);
      })
      .catch((e) => {
        if (active) setOverviewError(e.message);
      });
    return () => {
      active = false;
    };
  }, [revision]);
  useEffect(() => {
    let active = true;
    setRecent(null);
    setError("");
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (cursor) query.set("cursor", cursor);
    if (kind) query.set(kind.includes(".") ? "source" : "kind", kind);
    void api<WorkspaceActivityPage>(
      `/workspace/activity?${query}`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((x) => {
        if (active) {
          setRecent(x);
          setSources(x.sources);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [kind, cursor, revision]);
  return (
    <section className="workspace-home">
      <header className="workspace-welcome">
        <div>
          <h1>{t("workspace.greeting", { name })}</h1>
          <span
            className="workspace-date-trigger"
            role="button"
            tabIndex={0}
            aria-haspopup="dialog"
            onClick={() => setCalendarOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setCalendarOpen(true);
              }
            }}
          >
            {dateText}
          </span>
        </div>
      </header>
      <PluginSlot slot="home.actions" scope="home" />
      <PluginSlot slot="home.cards" scope="home" />
      <div className="workspace-columns">
        <section className="workspace-panel">
          <header>
            <h2>
              <Clock3 size={18} />
              {t("home.tab.recent")}
            </h2>
          </header>
          <div className="home-tabs" role="tablist">
            {["", "document", "library", "folder", "file"].map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={kind === k}
                className={kind === k ? "active" : ""}
                onClick={() => {
                  setKind(k);
                  setPages([null]);
                }}
              >
                {t(
                  k
                    ? (`workspace.kind.${k}` as Parameters<typeof t>[0])
                    : "workspace.all",
                )}
              </button>
            ))}
            {sources.map((source) => (
              <button
                key={source.id}
                role="tab"
                aria-selected={kind === source.id}
                className={kind === source.id ? "active" : ""}
                onClick={() => {
                  setKind(source.id);
                  setPages([null]);
                }}
              >
                {source.title[bilingualLocale(locale)]}
              </button>
            ))}
          </div>
          {!!recent?.unavailableSources.length && (
            <p role="status" className="subtle">
              {t("workspace.recentUnavailable")}
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          {!recent && !error && <p className="empty">{t("common.loading")}</p>}
          {recent?.items.length === 0 && (
            <p className="empty">{t("workspace.noRecent")}</p>
          )}
          <div className="workspace-recent">
            {recent?.items.map((item) => {
              const Icon =
                item.kind === "plugin"
                  ? activityIcons[item.icon]
                  : item.kind === "library"
                    ? BookOpen
                    : item.kind === "folder"
                      ? FolderOpen
                      : File;
              return (
                <div
                  key={JSON.stringify([
                    item.kind === "plugin" ? item.sourceId : item.kind,
                    item.id,
                  ])}
                >
                  {item.kind === "library" ||
                  (item.kind === "document" && item.format !== null) ? (
                    <FileIcon
                      r={{
                        kind: item.kind,
                        format: item.format,
                        title: item.title,
                      }}
                    />
                  ) : (
                    <span
                      className={`file-glyph workspace-glyph-${item.kind}`}
                      aria-hidden="true"
                    >
                      <Icon size={19} />
                    </span>
                  )}
                  <a href={item.href}>
                    <div className="resource-title-line">
                      <strong title={item.title}>
                        {item.kind === "document" || item.kind === "library"
                          ? splitTitleIcon(item.title).text
                          : item.title}
                      </strong>
                    </div>
                    <small>
                      <span>
                        {item.kind === "document" && item.format !== null
                          ? t(formatLabels[item.format])
                          : item.kind === "plugin"
                            ? item.sourceTitle[bilingualLocale(locale)]
                            : t(`workspace.kind.${item.kind}`)}
                      </span>
                      {item.kind === "document" && item.inLibrary && (
                        <span
                          className="workspace-recent-source"
                          title={item.libraryName ?? t("home.libraryDoc")}
                        >
                          <BookOpen size={12} aria-hidden="true" />
                          <span>
                            {item.libraryName ?? t("home.libraryDoc")}
                          </span>
                        </span>
                      )}
                      <span>
                        {listTime(item.visited_at, Date.now(), locale)}
                      </span>
                    </small>
                  </a>
                  {item.kind !== "plugin" &&
                    item.public &&
                    item.kind !== "file" && (
                      <CollectionAction
                        id={item.id}
                        kind={item.kind}
                        collected={item.collected}
                        changed={() => {
                          setPages([null]);
                          setRevision((n) => n + 1);
                        }}
                        onError={setError}
                      />
                    )}
                  <a className="icon" href={item.href} aria-label={item.title}>
                    <ArrowUpRight size={16} />
                  </a>
                </div>
              );
            })}
          </div>
          {recent && (pages.length > 1 || recent.nextCursor !== null) && (
            <footer className="workspace-pagination">
              <button
                disabled={pages.length === 1}
                onClick={() => setPages((old) => old.slice(0, -1))}
              >
                {t("discovery.previous")}
              </button>
              <button
                disabled={recent.nextCursor === null}
                onClick={() => setPages((old) => [...old, recent.nextCursor])}
              >
                {t("discovery.next")}
              </button>
            </footer>
          )}
        </section>
      </div>
      {calendarOpen && (
        <Dialog
          className="perpetual-calendar-dialog"
          title={t("calendar.title")}
          close={() => setCalendarOpen(false)}
        >
          <PerpetualCalendar />
        </Dialog>
      )}
    </section>
  );
}
