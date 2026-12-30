import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Inbox, Loader2, Search, X } from "lucide-react";
import RowActionsMenu from "./Rowactionsmenu";
import Pagination from "./Pagination";

/**
 * Reusable table: desktop table + stacked cards on mobile.
 *
 * Props
 *  columns        [{ key, header, render?(row, index), align?, width?, className?,
 *                    hideOnMobile?, mobilePosition?: "header", mobileStacked?: boolean,
 *                    mobileRender?(row, index) }]
 *                 - `key` supports dot paths ("user.name"); `render` overrides it.
 *                 - On mobile the first visible column is the card title, columns with
 *                   mobilePosition="header" sit beside it, the rest become label/value rows.
 *                 - mobileRender replaces `render` on mobile only (e.g. drop desktop widths).
 *                 - mobileStacked puts the label above the value (use it for long text
 *                   such as descriptions); otherwise the value sits right of the label.
 *  data           array of rows
 *  actions        [{ label, icon, onClick(row), danger?, disabled?, divider?, hidden?(row) }]
 *                 or a function (row) => that array. Omit for no action column.
 *  loading        shows skeleton rows
 *  rowKey         field name or (row, index) => key   (default "id")
 *  title          card heading
 *  search         { value, onChange(value: string), placeholder? }  -> shows a search box
 *                 (controlled; debounce in the parent if you hit an API)
 *  headerActions  [{ label, icon, onClick, variant?: "primary"|"secondary"|"icon",
 *                    loading?, disabled?, hidden? }]  -> buttons on the right of the heading
 *                 ("icon" renders icon-only, label becomes the tooltip/aria-label)
 *  headerExtra    any custom node, rendered after headerActions
 *  empty          { icon, title, description }
 *  skeletonRows   number of placeholder rows (default 5)
 */

const DESKTOP_QUERY = "(min-width: 640px)"; // Tailwind `sm`

/**
 * True on desktop-width screens. Used to render ONE layout (table or cards) instead of
 * both, which avoids duplicate DOM ids and double-mounted cells/menus.
 */
function useIsDesktop(query = DESKTOP_QUERY) {
  const read = () =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia(query).matches
      : true;
  const [matches, setMatches] = useState(read);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia(query);
    const onChange = (e) => setMatches(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}

const ALIGN = { left: "text-left", center: "text-center", right: "text-right" };
const SKELETON_WIDTHS = ["w-28", "w-20", "w-24", "w-16", "w-24"];

const getValue = (row, path) => path.split(".").reduce((o, k) => o?.[k], row);

const renderCell = (col, row, index) => {
  if (col.render) return col.render(row, index);
  const value = getValue(row, col.key);
  return value === null || value === undefined || value === "" ? "—" : value;
};

const getRowKey = (row, index, rowKey) =>
  typeof rowKey === "function" ? rowKey(row, index) : (row?.[rowKey] ?? index);

const BUTTON_STYLES = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  outline: "btn-outline",
  icon: "btn-icon",
};

function HeaderButton({
  label,
  icon: Icon,
  onClick,
  variant = "secondary",
  loading,
  disabled,
}) {
  const iconOnly = variant === "icon";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      className={`btn-sm ${BUTTON_STYLES[variant]}`}
    >
      {loading ? (
        <Loader2 size={16} className="animate-spin" />
      ) : (
        Icon && <Icon size={iconOnly ? 18 : 16} strokeWidth={2} />
      )}
      {!iconOnly && label}
    </button>
  );
}

function SearchBox({ value = "", onChange, placeholder = "Search..." }) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <Search
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/50 pl-9 pr-8 text-[13.5px] text-slate-700 placeholder:text-slate-400 transition-colors focus:border-secondary-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-secondary-500/20 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:bg-transparent"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange?.("")}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

function EmptyState({
  icon: Icon = Inbox,
  title = "Nothing to show",
  description,
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-700/40 dark:text-slate-500">
        <Icon size={22} />
      </div>
      <p className="text-[14px] font-medium text-slate-700 dark:text-slate-200">
        {title}
      </p>
      {description && (
        <p className="max-w-xs text-[12.5px] text-slate-400 dark:text-slate-500">
          {description}
        </p>
      )}
    </div>
  );
}

const renderMobileCell = (col, row, index) =>
  col.mobileRender ? col.mobileRender(row, index) : renderCell(col, row, index);

// Direct children of a mobile value may carry desktop sizing (min-w-*, w-*, nowrap).
// Clamp them so they can never push wider than the card.
const MOBILE_VALUE_GUARD = "[&>*]:!min-w-0 [&>*]:!max-w-full";

/** One label/value line inside a mobile card. Long values wrap instead of overlapping the label. */
function MobileField({ col, row, index }) {
  const value = renderMobileCell(col, row, index);

  if (col.mobileStacked) {
    return (
      <div>
        <dt className="text-[11.5px] font-medium text-slate-400 dark:text-slate-500">
          {col.header}
        </dt>
        <dd className={`mt-1 min-w-0 break-words text-[13px] leading-relaxed text-slate-700 dark:text-slate-200 ${MOBILE_VALUE_GUARD}`}>
          {value}
        </dd>
      </div>
    );
  }

  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="w-24 shrink-0 pt-px text-slate-400 dark:text-slate-500">
        {col.header}
      </dt>
      <dd className={`flex min-w-0 flex-1 justify-end break-words text-right text-slate-700 dark:text-slate-200 ${MOBILE_VALUE_GUARD}`}>
        {value}
      </dd>
    </div>
  );
}

const isPinnedColumn = (col, index) => {
  if (index === 0) return true; // First identifier column stays visible.
  if (col.alwaysVisible) return true;
  if (col.key === "actions" || col.key === "inlineControls") return true;
  if (!col.header && col.align === "right") return true; // Icon-only right controls.
  return false;
};

/**
 * Grid displaying columns that were automatically collapsed into the row dropdown.
 */
function HiddenColumnsGrid({ hiddenColumns, row, index, title }) {
  if (!hiddenColumns?.length) return null;
  return (
    <div className={title ? "border-b border-slate-100 px-4 py-3 dark:border-slate-700/60" : "px-4 py-3"}>
      {title && (
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
          {title}
        </p>
      )}
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {hiddenColumns.map((col) => (
          <div
            key={col.key}
            className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-slate-200/70 bg-white/80 px-3 py-2 dark:border-slate-700/60 dark:bg-slate-800/40"
          >
            <dt className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
              {col.header || col.key}
            </dt>
            <dd className="min-w-0 break-words text-[12.5px] font-medium text-slate-700 dark:text-slate-200">
              {renderCell(col, row, index)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function DataTable({
  columns = [],
  data = [],
  actions,
  loading = false,
  rowKey = "id",
  title,
  search,
  headerActions,
  headerExtra,
  empty,
  skeletonRows = 5,
  pageSize = 10,
  itemLabel = "",
  pagination,
  renderExpandedRow,
  isRowExpanded,
  onToggleExpand,
}) {
  const resetKey = `${data.length}|${search?.value ?? ""}`;
  const [clientPageState, setClientPageState] = useState({ page: 1, key: resetKey });
  const [clientPageSize, setClientPageSize] = useState(pageSize);

  const isServerPaged = Boolean(pagination);
  const clientPage = clientPageState.key === resetKey ? clientPageState.page : 1;
  const activePage = isServerPaged ? pagination.page : clientPage;
  const activePageSize = isServerPaged ? pagination.pageSize : clientPageSize;
  const totalItems = isServerPaged ? pagination.totalItems : data.length;

  const setClientPage = useCallback(
    (nextPage) => setClientPageState({ page: nextPage, key: resetKey }),
    [resetKey]
  );

  // Automatic responsive column collapse (keeps table strictly <= 100% width)
  const containerRef = useRef(null);
  const tableRef = useRef(null);
  const colWidthsRef = useRef({});
  const [hiddenKeys, setHiddenKeys] = useState([]);
  const [openRowKeys, setOpenRowKeys] = useState(() => new Set());

  const toggleOverflowRow = useCallback((key) => {
    setOpenRowKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const rowsToRender = useMemo(() => {
    if (isServerPaged || !activePageSize || data.length <= activePageSize) {
      return data;
    }
    const start = (activePage - 1) * activePageSize;
    return data.slice(start, start + activePageSize);
  }, [data, isServerPaged, activePage, activePageSize]);

  const hasActions = !!actions;
  const getActions = (row) =>
    (typeof actions === "function" ? actions(row) : actions || []).filter(
      (a) => !(typeof a.hidden === "function" ? a.hidden(row) : a.hidden),
    );

  const visibleOnMobile = columns.filter((c) => !c.hideOnMobile);
  const [titleCol, ...restCols] = visibleOnMobile;
  const headerCols = restCols.filter((c) => c.mobilePosition === "header");
  const bodyCols = restCols.filter((c) => c.mobilePosition !== "header");

  const isDesktop = useIsDesktop();
  const isEmpty = !loading && data.length === 0;
  const searchTerm = search?.value?.trim();
  const visibleHeaderActions = (headerActions || []).filter((a) => !a.hidden);
  const hasHeaderRight = visibleHeaderActions.length > 0 || !!headerExtra;

  // Partition columns into visible vs collapsed (right-to-left, keeping icons/actions pinned
  // and at least 2 data columns visible on desktop).
  const hiddenKeySet = useMemo(() => new Set(hiddenKeys), [hiddenKeys]);
  const visibleColumns = useMemo(
    () => columns.filter((col) => !hiddenKeySet.has(col.key)),
    [columns, hiddenKeySet]
  );
  const hiddenColumns = useMemo(
    () => columns.filter((col) => hiddenKeySet.has(col.key)),
    [columns, hiddenKeySet]
  );
  const hasOverflowColumns = hiddenColumns.length > 0;

  // Keep desktop table strictly inside 100% container width by collapsing rightmost
  // non-pinned columns when overflowing and restoring them when space returns.
  useEffect(() => {
    if (!isDesktop || isEmpty || loading) return undefined;
    const container = containerRef.current;
    const table = tableRef.current;
    if (!container || !table) return undefined;

    let rafId = 0;

    const measureAndAdjust = () => {
      rafId = 0;
      const availableWidth = container.clientWidth;
      if (availableWidth <= 0) return;

      // Record rendered widths of currently visible columns so restore checks don't oscillate.
      const ths = table.querySelectorAll("thead th[data-col-key]");
      ths.forEach((th) => {
        const key = th.getAttribute("data-col-key");
        if (key && th.offsetWidth > 0) {
          colWidthsRef.current[key] = th.offsetWidth;
        }
      });

      const scrollWidth = table.scrollWidth;
      const currentHidden = new Set(hiddenKeys);
      const dataCols = columns.filter((c, idx) => !isPinnedColumn(c, idx));
      const visibleDataCols = dataCols.filter((c) => !currentHidden.has(c.key));
      // Keep at least 2 columns total (first identifier + 1 more data column) visible.
      const minVisibleDataCols = 1;

      if (scrollWidth > availableWidth + 2 && visibleDataCols.length > minVisibleDataCols) {
        const candidate = visibleDataCols[visibleDataCols.length - 1];
        setHiddenKeys((prev) =>
          prev.includes(candidate.key) ? prev : [candidate.key, ...prev]
        );
        return;
      }

      if (hiddenKeys.length > 0) {
        const nextToRestore = hiddenKeys[0];
        const neededWidth = (colWidthsRef.current[nextToRestore] || 130) + 28;
        const spareWidth = availableWidth - scrollWidth;
        if (spareWidth >= neededWidth) {
          setHiddenKeys((prev) => prev.slice(1));
        }
      }
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(measureAndAdjust);
    };

    schedule();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    if (ro) ro.observe(container);
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [columns, hiddenKeys, isDesktop, isEmpty, loading, rowsToRender.length]);

  return (
    <div
      aria-busy={loading}
      className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-[#1C2536]"
    >
      {(title || hasHeaderRight || search) && (
        <div className="space-y-3 border-b border-slate-100 px-5 py-4 dark:border-slate-700 sm:px-6">
          {(title || hasHeaderRight) && (
            <div className="flex items-center justify-between gap-3">
              {title ? (
                <h2 className="min-w-0 truncate text-[15px] font-semibold text-slate-800 dark:text-white">
                  {title}
                </h2>
              ) : (
                <span />
              )}
              {hasHeaderRight && (
                <div className="flex shrink-0 items-center gap-2">
                  {visibleHeaderActions.map((action) => (
                    <HeaderButton key={action.label} {...action} />
                  ))}
                  {headerExtra}
                </div>
              )}
            </div>
          )}
          {search && <SearchBox {...search} />}
        </div>
      )}

      {/* Desktop */}
      {!isEmpty && isDesktop && (
        <div ref={containerRef} className="w-full overflow-hidden">
          <table ref={tableRef} className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50/70 text-left text-slate-800 dark:bg-slate-800/30 dark:text-slate-200">
                {visibleColumns.map((col) => (
                  <th
                    key={col.key}
                    data-col-key={col.key}
                    scope="col"
                    style={col.width ? { width: col.width } : undefined}
                    className={`whitespace-nowrap px-4 py-3 font-semibold ${ALIGN[col.align] || ""}`}
                  >
                    {col.header}
                  </th>
                ))}
                {(hasActions || hasOverflowColumns || onToggleExpand) && (
                  <th scope="col" className="w-[1%] whitespace-nowrap px-3 py-3 text-right font-semibold">
                    Actions
                  </th>
                )}
              </tr>
            </thead>

            <tbody>
              {loading
                ? Array.from({ length: skeletonRows }).map((_, r) => (
                    <tr
                      key={r}
                      className="border-t border-slate-100 dark:border-slate-700/70"
                    >
                      {visibleColumns.map((col, c) => (
                        <td key={col.key} className="px-4 py-3.5">
                          <div
                            className={`h-4 animate-pulse rounded bg-slate-100 dark:bg-slate-700/50 ${
                              SKELETON_WIDTHS[(r + c) % SKELETON_WIDTHS.length]
                            }`}
                          />
                        </td>
                      ))}
                      {(hasActions || hasOverflowColumns || onToggleExpand) && (
                        <td className="px-3 py-3.5">
                          <div className="ml-auto h-4 w-5 animate-pulse rounded bg-slate-100 dark:bg-slate-700/50" />
                        </td>
                      )}
                    </tr>
                  ))
                : rowsToRender.map((row, i) => {
                    const key = getRowKey(row, i, rowKey);
                    const customExpanded =
                      Boolean(renderExpandedRow) &&
                      Boolean(isRowExpanded?.(row, i));
                    const overflowExpanded =
                      hasOverflowColumns && openRowKeys.has(key);
                    const expanded = customExpanded || overflowExpanded;
                    const colCount =
                      visibleColumns.length + (hasActions || hasOverflowColumns || onToggleExpand ? 1 : 0);
                    return (
                      <React.Fragment key={key}>
                        <tr
                          style={
                            i < 8 ? { animationDelay: `${i * 30}ms` } : undefined
                          }
                          className={`motion-row-enter border-t border-slate-100 transition-colors hover:bg-slate-50/60 dark:border-slate-700/70 dark:hover:bg-slate-700/20 ${
                            expanded ? "bg-primary-50/25 dark:bg-primary-950/15" : ""
                          }`}
                        >
                          {visibleColumns.map((col) => (
                            <td
                              key={col.key}
                              className={`min-w-0 wrap-anywhere px-4 py-3 text-[13.5px] text-slate-700 dark:text-slate-200 ${
                                ALIGN[col.align] || ""
                              } ${col.className || ""}`}
                            >
                              {renderCell(col, row, i)}
                            </td>
                          ))}
                          {(hasActions || hasOverflowColumns || onToggleExpand) && (
                            <td className="w-[1%] whitespace-nowrap px-3 py-3 text-right">
                              <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                                {hasActions && (
                                  <RowActionsMenu row={row} actions={getActions(row)} />
                                )}
                                {(Boolean(onToggleExpand) || (hasOverflowColumns && !renderExpandedRow)) && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (onToggleExpand) onToggleExpand(row, i);
                                      else toggleOverflowRow(key);
                                    }}
                                    aria-expanded={expanded}
                                    aria-label={expanded ? "Collapse details" : "Expand details"}
                                    title={
                                      expanded
                                        ? "Collapse details"
                                        : hasOverflowColumns
                                        ? `Show ${hiddenColumns.length} more field${hiddenColumns.length === 1 ? "" : "s"}`
                                        : "Expand details"
                                    }
                                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                                      expanded
                                        ? "border-primary-200 bg-primary-50 text-primary-600 dark:border-primary-500/40 dark:bg-primary-500/20 dark:text-primary-300"
                                        : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400 dark:hover:bg-slate-700/60"
                                    }`}
                                  >
                                    {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                        {expanded && (
                          <tr className="border-t border-slate-100/80 bg-slate-50/60 dark:border-slate-700/60 dark:bg-slate-800/25">
                            <td colSpan={colCount} className="p-0">
                              {hasOverflowColumns && (
                                <HiddenColumnsGrid
                                  hiddenColumns={hiddenColumns}
                                  row={row}
                                  index={i}
                                  title={customExpanded ? "More Details" : undefined}
                                />
                              )}
                              {customExpanded && renderExpandedRow(row, i)}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
            </tbody>
          </table>
        </div>
      )}

      {/* Mobile */}
      {!isEmpty && !isDesktop && (
        <div className="divide-y divide-slate-100 dark:divide-slate-700">
          {loading
            ? Array.from({ length: Math.min(skeletonRows, 3) }).map((_, i) => (
                <div key={i} className="px-5 py-4">
                  <div className="h-10 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-700/50" />
                </div>
              ))
            : rowsToRender.map((row, i) => (
                <div key={getRowKey(row, i, rowKey)} className="px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 break-words">
                      {titleCol && renderMobileCell(titleCol, row, i)}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {headerCols.map((col) => (
                        <React.Fragment key={col.key}>
                          {renderMobileCell(col, row, i)}
                        </React.Fragment>
                      ))}
                      {hasActions && (
                        <RowActionsMenu row={row} actions={getActions(row)} />
                      )}
                    </div>
                  </div>

                  {bodyCols.length > 0 && (
                    <dl className="mt-3.5 space-y-2.5 border-t border-dashed border-slate-100 pt-3.5 text-[12.5px] dark:border-slate-700/70">
                      {bodyCols.map((col) => (
                        <MobileField key={col.key} col={col} row={row} index={i} />
                      ))}
                    </dl>
                  )}
                </div>
              ))}
        </div>
      )}

      {isEmpty && (
        <EmptyState
          {...(searchTerm
            ? {
                icon: Search,
                title: "No results found",
                description: `Nothing matches “${searchTerm}”. Try a different search.`,
              }
            : empty)}
        />
      )}

      {!loading && totalItems > activePageSize && (
        <Pagination
          page={activePage}
          pageSize={activePageSize}
          totalItems={totalItems}
          itemLabel={itemLabel || pagination?.itemLabel || ""}
          onPageChange={
            isServerPaged ? pagination.onPageChange : setClientPage
          }
          onPageSizeChange={
            isServerPaged
              ? pagination.onPageSizeChange
              : (nextSize) => {
                  setClientPageSize(nextSize);
                  setClientPage(1);
                }
          }
        />
      )}
    </div>
  );
}