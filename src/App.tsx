import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { BlockitClient } from '@lark-opdev/block-docs-addon-api';
import './index.css';
import orgRecords from './data/orgRecords.json';

type OrgNode = {
  id: string;
  name: string;
  title: string;
  department: string;
  teamSize: number;
  accentColor: string;
  children: OrgNode[];
};

type OrgMeta = {
  root: OrgNode | null;
  parentById: Record<string, string | null>;
  nodeById: Record<string, OrgNode>;
  depthById: Record<string, number>;
  searchableNodes: Array<{ id: string; name: string; title: string; department: string }>;
};

type OrgRecord = {
  employee_id: string;
  parent_id: string | null;
  name: string;
  title: string;
  department: string;
};

type BaseLocation = {
  baseToken: string;
  tableId: string;
  viewId: string;
};

type LocaleKey = 'zh-CN' | 'en-US' | 'ja-JP';

type Copy = {
  title: string;
  setupTitle: string;
  setupDescription: string;
  sourceUrlLabel: string;
  baseTokenLabel: string;
  tableIdLabel: string;
  viewIdLabel: string;
  continueButton: string;
  settingsButton: string;
  changeSourceButton: string;
  previewSnapshotNote: string;
  readyStatus: string;
  configureStatus: string;
  noData: string;
  summary: (nodes: number, departments: number, zoom: number) => string;
  restoreExpand: string;
  zoomIn: string;
  zoomOut: string;
  reset: string;
  fitToScreen: string;
  searchPlaceholder: string;
  noSearchResults: string;
  openFullscreenPage: string;
  enterFullscreen: string;
  exitFullscreen: string;
  chartPreviewTitle: string;
  teamSize: (count: number) => string;
  expandDirectReports: (expanded: boolean, count: number) => string;
};

const BASE_URL = 'https://example.larksuite.com/base/bascn_demoOrgChart001?table=tbl_demoEmployees001&view=vew_demoDefault001';
const STORAGE_KEY = 'org-chart-selected-source';
const ACCENT_COLORS = ['#6a5cff', '#2f8cff', '#00c2a8', '#ffb020', '#ff5a6b', '#ad6cff'];
const MIN_SCALE = 0.3;
const MAX_SCALE = 1.8;

const getDocMiniApp = () => {
  try {
    return new BlockitClient().initAPI();
  } catch {
    return null;
  }
};

const COPY_MAP: Record<LocaleKey, Copy> = {
  'zh-CN': {
    title: '组织架构预览',
    setupTitle: '选择数据源',
    setupDescription: '首次进入 ISV 时，请先选择 Base、Table 和 View。当前版本继续使用内置快照渲染预览，后续接入实时数据后可直接复用这组配置。',
    sourceUrlLabel: 'Base URL（可选，粘贴后自动解析）',
    baseTokenLabel: 'Base Token',
    tableIdLabel: 'Table ID',
    viewIdLabel: 'View ID',
    continueButton: '保存并进入预览',
    settingsButton: '设定',
    changeSourceButton: '更改数据源',
    previewSnapshotNote: '当前预览使用内置组织架构快照渲染。',
    readyStatus: '已完成数据源配置',
    configureStatus: '等待选择数据源',
    noData: '没有读取到可构建组织树的数据。',
    summary: (nodes, departments, zoom) => `共 ${nodes} 个组织节点，一级部门 ${departments} 个，当前缩放 ${zoom}%`,
    restoreExpand: '恢复默认展开',
    zoomIn: '放大',
    zoomOut: '缩小',
    reset: '重置',
    fitToScreen: '适应屏幕',
    searchPlaceholder: '搜索人名',
    noSearchResults: '没有匹配的人名',
    openFullscreenPage: '全屏打开',
    enterFullscreen: '进入全屏',
    exitFullscreen: '退出全屏',
    chartPreviewTitle: '组织架构预览',
    teamSize: (count) => `${count} 人`,
    expandDirectReports: (expanded, count) => `${expanded ? '收起' : '展开'} ${count} 个直属下级`,
  },
  'en-US': {
    title: 'Org Chart Preview',
    setupTitle: 'Choose Data Source',
    setupDescription: 'When entering the ISV for the first time, choose the Base, Table and View first. This version still renders a built-in snapshot preview and can reuse the same configuration when live data is connected.',
    sourceUrlLabel: 'Base URL (optional, auto-parse when pasted)',
    baseTokenLabel: 'Base Token',
    tableIdLabel: 'Table ID',
    viewIdLabel: 'View ID',
    continueButton: 'Save and Open Preview',
    settingsButton: 'Settings',
    changeSourceButton: 'Change Data Source',
    previewSnapshotNote: 'The current preview is rendered from a built-in org chart snapshot.',
    readyStatus: 'Data source configured',
    configureStatus: 'Waiting for data source',
    noData: 'No data is available to build the organization tree.',
    summary: (nodes, departments, zoom) => `${nodes} nodes, ${departments} top-level departments, zoom ${zoom}%`,
    restoreExpand: 'Restore Default Expand',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    reset: 'Reset',
    fitToScreen: 'Fit to Screen',
    searchPlaceholder: 'Search by name',
    noSearchResults: 'No matching people',
    openFullscreenPage: 'Open Fullscreen',
    enterFullscreen: 'Enter Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    chartPreviewTitle: 'Org Chart Preview',
    teamSize: (count) => `${count} people`,
    expandDirectReports: (expanded, count) => `${expanded ? 'Hide' : 'Show'} ${count} direct reports`,
  },
  'ja-JP': {
    title: '組織図プレビュー',
    setupTitle: 'データソースを選択',
    setupDescription: 'ISV に初回アクセスした際に、Base、Table、View を選択してください。現在のバージョンは内蔵スナップショットでプレビューを表示し、後でリアルタイムデータに接続しても同じ設定を再利用できます。',
    sourceUrlLabel: 'Base URL（任意、貼り付け時に自動解析）',
    baseTokenLabel: 'Base Token',
    tableIdLabel: 'Table ID',
    viewIdLabel: 'View ID',
    continueButton: '保存してプレビューへ',
    settingsButton: '設定',
    changeSourceButton: 'データソースを変更',
    previewSnapshotNote: '現在のプレビューは内蔵の組織図スナップショットを使用しています。',
    readyStatus: 'データソース設定済み',
    configureStatus: 'データソース選択待ち',
    noData: '組織ツリーを構築できるデータがありません。',
    summary: (nodes, departments, zoom) => `ノード ${nodes} 件、第一階層部門 ${departments} 件、ズーム ${zoom}%`,
    restoreExpand: '初期展開に戻す',
    zoomIn: '拡大',
    zoomOut: '縮小',
    reset: 'リセット',
    fitToScreen: '画面に合わせる',
    searchPlaceholder: '氏名で検索',
    noSearchResults: '該当する名前がありません',
    openFullscreenPage: '全画面で開く',
    enterFullscreen: '全画面表示',
    exitFullscreen: '全画面終了',
    chartPreviewTitle: '組織図プレビュー',
    teamSize: (count) => `${count} 名`,
    expandDirectReports: (expanded, count) => `${expanded ? '折りたたむ' : '展開する'} ${count} 名の直属下位`,
  },
};

const parseBaseLocation = (url: string): BaseLocation => {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);

    return {
      baseToken: segments[segments.length - 1] || '',
      tableId: parsed.searchParams.get('table') || '',
      viewId: parsed.searchParams.get('view') || '',
    };
  } catch {
    return {
      baseToken: '',
      tableId: '',
      viewId: '',
    };
  }
};

const detectLocale = (): LocaleKey => {
  const language = typeof window !== 'undefined' ? window.navigator.language.toLowerCase() : 'en-us';
  if (language.startsWith('ja')) {
    return 'ja-JP';
  }
  if (language.startsWith('zh')) {
    return 'zh-CN';
  }
  return 'en-US';
};

const detectMobile = (): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }

  const ua = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|android|mobile|harmonyos/.test(ua);
};

const isStandaloneMode = (): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }

  return new URLSearchParams(window.location.search).get('standalone') === '1';
};

const countNodes = (node: OrgNode): number => 1 + node.children.reduce((total, child) => total + countNodes(child), 0);

const buildOrgMeta = (records: OrgRecord[]): OrgMeta => {
  const nodeMap = new Map<string, OrgNode>();
  const parentById: Record<string, string | null> = {};
  const nodeById: Record<string, OrgNode> = {};
  const depthById: Record<string, number> = {};

  records.forEach((record, index) => {
    const node = {
      id: record.employee_id,
      name: record.name,
      title: record.title,
      department: record.department,
      teamSize: 0,
      accentColor: ACCENT_COLORS[index % ACCENT_COLORS.length],
      children: [],
    };
    nodeMap.set(record.employee_id, node);
    nodeById[record.employee_id] = node;
    parentById[record.employee_id] = record.parent_id;
  });

  let root: OrgNode | null = null;

  records.forEach((record) => {
    const node = nodeMap.get(record.employee_id);
    if (!node) {
      return;
    }

    if (!record.parent_id) {
      root = node;
      return;
    }

    const parent = nodeMap.get(record.parent_id);
    if (parent) {
      parent.children.push(node);
    }
  });

  const computeTeamSize = (node: OrgNode): number => {
    const total = node.children.reduce((sum, child) => sum + 1 + computeTeamSize(child), 0);
    node.teamSize = total;
    return total;
  };

  const sortChildren = (node: OrgNode) => {
    node.children.sort((left, right) => left.id.localeCompare(right.id));
    node.children.forEach(sortChildren);
  };

  const assignDepth = (node: OrgNode, depth: number) => {
    depthById[node.id] = depth;
    node.children.forEach((child) => assignDepth(child, depth + 1));
  };

  if (!root) {
    return {
      root: null,
      parentById,
      nodeById,
      depthById,
      searchableNodes: [],
    };
  }

  sortChildren(root);
  computeTeamSize(root);
  assignDepth(root, 0);

  return {
    root,
    parentById,
    nodeById,
    depthById,
    searchableNodes: records.map((record) => ({
      id: record.employee_id,
      name: record.name,
      title: record.title,
      department: record.department,
    })),
  };
};

const isInteractiveElement = (target: EventTarget | null): boolean => {
  if (!target) {
    return false;
  }

  if (target instanceof HTMLElement) {
    return Boolean(target.closest('button, a, input, textarea, select, label, .org-card, .org-card__toggle'));
  }

  if (target instanceof Node && target.parentElement) {
    return Boolean(target.parentElement.closest('button, a, input, textarea, select, label, .org-card, .org-card__toggle'));
  }

  return false;
};

const OrgCard = ({
  node,
  depth,
  copy,
  expandedIds,
  onToggle,
  focusedNodeId,
}: {
  node: OrgNode;
  depth: number;
  copy: Copy;
  expandedIds: Set<string>;
  onToggle: (nodeId: string) => void;
  focusedNodeId: string | null;
}) => {
  const expanded = expandedIds.has(node.id);
  const hasChildren = node.children.length > 0;

  return (
    <div className="org-branch">
      <article
        className={`org-card ${focusedNodeId === node.id ? 'org-card--focused' : ''}`}
        data-node-id={node.id}
        onPointerDown={(event) => event.stopPropagation()}
        style={{ borderColor: node.accentColor }}
      >
        <div className="org-card__header">
          <div className="org-card__avatar" style={{ color: node.accentColor, backgroundColor: `${node.accentColor}1A` }}>
            {node.name.slice(0, 1)}
          </div>
          <div className="org-card__meta">
            <strong>{node.name}</strong>
            <span>{node.title}</span>
          </div>
          <div className="org-card__headcount">{copy.teamSize(node.teamSize)}</div>
        </div>
        <div className="org-card__department" style={{ color: node.accentColor }}>
          {node.department}
        </div>
      </article>

      {hasChildren ? (
        <>
          <button
            className="org-card__toggle"
            onClick={() => onToggle(node.id)}
            onPointerDown={(event) => event.stopPropagation()}
            type="button"
          >
            {copy.expandDirectReports(expanded, node.children.length)}
          </button>
          {expanded ? (
            <>
              <div className="org-branch__downline" />
              <div className="org-branch__children">
                <div className="org-branch__topline" />
                {node.children.map((child) => (
                  <div className="org-branch__child" key={child.id}>
                    <OrgCard
                      copy={copy}
                      depth={depth + 1}
                      expandedIds={expandedIds}
                      focusedNodeId={focusedNodeId}
                      node={child}
                      onToggle={onToggle}
                    />
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
};

export default () => {
  const defaultBaseLocation = useMemo(() => parseBaseLocation(BASE_URL), []);
  const records = orgRecords.records as OrgRecord[];
  const orgMeta = useMemo(() => buildOrgMeta(records), [records]);
  const data = orgMeta.root;
  const [locale, setLocale] = useState<LocaleKey>('en-US');
  const [isMobile, setIsMobile] = useState(false);
  const [standaloneMode, setStandaloneMode] = useState(false);
  const [draftConfig, setDraftConfig] = useState<BaseLocation>(defaultBaseLocation);
  const [urlDraft, setUrlDraft] = useState(BASE_URL);
  const [activeConfig, setActiveConfig] = useState<BaseLocation | null>(null);
  const [showSourceForm, setShowSourceForm] = useState(true);
  const [renderVersion, setRenderVersion] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scale, setScale] = useState(0.85);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const [isDragging, setIsDragging] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [pendingFocusNodeId, setPendingFocusNodeId] = useState<string | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);
  const docMiniAppRef = useRef<ReturnType<typeof getDocMiniApp>>(null);

  const copy = COPY_MAP[locale];
  const defaultExpandedIds = useMemo(() => {
    const ids = new Set<string>();
    Object.entries(orgMeta.depthById).forEach(([nodeId, depth]) => {
      if (depth < 1) {
        ids.add(nodeId);
      }
    });
    return ids;
  }, [orgMeta.depthById]);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const searchResults = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    if (!keyword) {
      return [];
    }

    return orgMeta.searchableNodes
      .filter((node) => {
        return [node.name, node.title, node.department].some((field) => field.toLowerCase().includes(keyword));
      })
      .slice(0, 8);
  }, [orgMeta.searchableNodes, searchTerm]);

  useEffect(() => {
    const detected = detectLocale();
    setLocale(detected);
    setIsMobile(detectMobile());
    setStandaloneMode(isStandaloneMode());
    docMiniAppRef.current = getDocMiniApp();

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return;
    }

    try {
      const saved = JSON.parse(raw) as BaseLocation;
      if (saved.baseToken && saved.tableId && saved.viewId) {
        const savedUrl = `https://base.larksuite.com/base/${saved.baseToken}?table=${saved.tableId}&view=${saved.viewId}`;
        setDraftConfig(saved);
        setActiveConfig(saved);
        setUrlDraft(savedUrl);
        setShowSourceForm(false);
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    setExpandedIds(new Set(defaultExpandedIds));
  }, [defaultExpandedIds, activeConfig]);

  const zoomTo = (nextScale: number) => {
    const viewport = viewportRef.current;
    const clampedScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Number(nextScale.toFixed(2))));

    if (!viewport) {
      setScale(clampedScale);
      return;
    }

    const centerX = viewport.clientWidth / 2;
    const centerY = viewport.clientHeight / 2;
    const worldX = (centerX - pan.x) / scale;
    const worldY = (centerY - pan.y) / scale;

    setScale(clampedScale);
    setPan({
      x: centerX - worldX * clampedScale,
      y: centerY - worldY * clampedScale,
    });
  };

  const fitToScreen = () => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) {
      return;
    }

    const padding = 40;
    const contentWidth = content.scrollWidth;
    const contentHeight = content.scrollHeight;
    if (!contentWidth || !contentHeight) {
      return;
    }

    const fitScale = Math.max(
      MIN_SCALE,
      Math.min(
        MAX_SCALE,
        Number(
          Math.min(
            (viewport.clientWidth - padding) / contentWidth,
            (viewport.clientHeight - padding) / contentHeight
          ).toFixed(2)
        )
      )
    );

    setScale(fitScale);
    setPan({
      x: (viewport.clientWidth - contentWidth * fitScale) / 2,
      y: 24,
    });
  };

  const resetView = () => {
    setScale(1);
    setPan({ x: 24, y: 24 });
  };

  const restoreDefaultExpand = () => {
    setExpandedIds(new Set(defaultExpandedIds));
    setFocusedNodeId(null);
    setPendingFocusNodeId(null);
    setSearchTerm('');
    setRenderVersion((value) => value + 1);
  };

  const handleViewportWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && !event.metaKey) {
      return;
    }

    event.preventDefault();
    zoomTo(scale + (event.deltaY < 0 ? 0.1 : -0.1));
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }

    if (isInteractiveElement(event.target)) {
      return;
    }

    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) {
      return;
    }

    setPan({
      x: dragRef.current.panX + event.clientX - dragRef.current.startX,
      y: dragRef.current.panY + event.clientY - dragRef.current.startY,
    });
  };

  const stopDragging = () => {
    dragRef.current = null;
    setIsDragging(false);
  };

  useEffect(() => {
    if (!data || !activeConfig) {
      return;
    }

    const raf = window.requestAnimationFrame(() => {
      fitToScreen();
    });

    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, [activeConfig, data, isFullscreen, renderVersion]);

  useEffect(() => {
    if (!pendingFocusNodeId) {
      return;
    }

    const raf = window.requestAnimationFrame(() => {
      const viewport = viewportRef.current;
      const target = contentRef.current?.querySelector<HTMLElement>(`[data-node-id="${pendingFocusNodeId}"]`);
      if (!viewport || !target) {
        return;
      }

      const viewportRect = viewport.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const deltaX = viewportRect.left + viewportRect.width / 2 - (targetRect.left + targetRect.width / 2);
      const deltaY = viewportRect.top + viewportRect.height / 2 - (targetRect.top + targetRect.height / 2);

      setPan((current) => ({
        x: current.x + deltaX,
        y: current.y + deltaY,
      }));
      setFocusedNodeId(pendingFocusNodeId);
      setPendingFocusNodeId(null);
    });

    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, [pendingFocusNodeId, expandedIds, scale]);

  const enterFullscreen = async () => {
    const docMiniApp = docMiniAppRef.current;
    if (!docMiniApp) {
      return;
    }

    try {
      await docMiniApp.View.Action.requestFullscreen({});
      setIsFullscreen(true);
      return;
    } catch {
      try {
        await docMiniApp.Service.Fullscreen.enterFullscreen();
        setIsFullscreen(true);
        return;
      } catch {
        setIsFullscreen(false);
      }
    }
  };

  const exitFullscreen = async () => {
    const docMiniApp = docMiniAppRef.current;
    if (!docMiniApp) {
      return;
    }

    try {
      await docMiniApp.View.Action.exitFullscreen();
      setIsFullscreen(false);
      return;
    } catch {
      try {
        await docMiniApp.Service.Fullscreen.exitFullscreen();
        setIsFullscreen(false);
        return;
      } catch {}
    }
  };

  const updateDraftConfig = (key: keyof BaseLocation, value: string) => {
    setDraftConfig((current) => ({
      ...current,
      [key]: value.trim(),
    }));
  };

  const handleUrlChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextUrl = event.target.value;
    setUrlDraft(nextUrl);

    if (nextUrl.includes('/base/')) {
      const parsed = parseBaseLocation(nextUrl);
      if (parsed.baseToken || parsed.tableId || parsed.viewId) {
        setDraftConfig((current) => ({
          baseToken: parsed.baseToken || current.baseToken,
          tableId: parsed.tableId || current.tableId,
          viewId: parsed.viewId || current.viewId,
        }));
      }
    }
  };

  const saveDataSource = () => {
    if (!draftConfig.baseToken || !draftConfig.tableId || !draftConfig.viewId) {
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draftConfig));
    setActiveConfig(draftConfig);
    setShowSourceForm(false);
    setRenderVersion((value) => value + 1);
  };

  const toggleNode = (nodeId: string) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  const jumpToNode = (nodeId: string) => {
    const nextExpanded = new Set(expandedIds);
    let currentId = orgMeta.parentById[nodeId];
    while (currentId) {
      nextExpanded.add(currentId);
      currentId = orgMeta.parentById[currentId];
    }
    setExpandedIds(nextExpanded);
    setPendingFocusNodeId(nodeId);
    setFocusedNodeId(nodeId);
    setSearchTerm('');
  };

  const openStandalonePage = () => {
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('standalone', '1');
    const target = nextUrl.toString();
    const opened = window.open(target, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.href = target;
    }
  };

  return (
    <main className={`org-app ${standaloneMode ? 'org-app--standalone' : ''}`}>
      <section className={`org-shell ${standaloneMode ? 'org-shell--standalone' : ''}`}>
        <div className="org-shell__header">
          <div>
            {!standaloneMode ? <h1>{copy.title}</h1> : null}
          </div>
          <div className="org-shell__header-actions">
            {isMobile && !standaloneMode && activeConfig ? (
              <button className="org-header-button org-header-button--primary" onClick={openStandalonePage} type="button">
                {copy.openFullscreenPage}
              </button>
            ) : null}
            {!standaloneMode && activeConfig ? (
              <button className="org-header-button" onClick={() => setShowSourceForm(true)} type="button">
                {copy.settingsButton}
              </button>
            ) : null}
            {!standaloneMode ? (
              <div className={`org-shell__status ${activeConfig ? 'org-shell__status--ready' : ''}`}>
                <span className="org-shell__status-dot" />
                {activeConfig ? copy.readyStatus : copy.configureStatus}
              </div>
            ) : null}
          </div>
        </div>

        {showSourceForm ? (
          <section className={`org-source-overlay ${activeConfig ? 'org-source-overlay--modal' : ''}`}>
            <div className="org-source-card">
              <div className="org-source-card__header">
                <div>
                  <div className="org-source-card__title">{copy.setupTitle}</div>
                  <p className="org-source-card__description">{copy.setupDescription}</p>
                </div>
                {activeConfig ? (
                  <button aria-label="Close settings" className="org-close-button" onClick={() => setShowSourceForm(false)} type="button">
                    ×
                  </button>
                ) : null}
              </div>

              <div className="org-source-form">
                <label className="org-source-form__field">
                  <span>{copy.sourceUrlLabel}</span>
                  <input onChange={handleUrlChange} type="text" value={urlDraft} />
                </label>
                <label className="org-source-form__field">
                  <span>{copy.baseTokenLabel}</span>
                  <input onChange={(event) => updateDraftConfig('baseToken', event.target.value)} type="text" value={draftConfig.baseToken} />
                </label>
                <label className="org-source-form__field">
                  <span>{copy.tableIdLabel}</span>
                  <input onChange={(event) => updateDraftConfig('tableId', event.target.value)} type="text" value={draftConfig.tableId} />
                </label>
                <label className="org-source-form__field">
                  <span>{copy.viewIdLabel}</span>
                  <input onChange={(event) => updateDraftConfig('viewId', event.target.value)} type="text" value={draftConfig.viewId} />
                </label>
              </div>

              <div className="org-source-card__actions">
                {activeConfig ? (
                  <button className="org-link-button" onClick={() => setShowSourceForm(false)} type="button">
                    {copy.changeSourceButton}
                  </button>
                ) : null}
                <button
                  className="org-primary-button"
                  disabled={!draftConfig.baseToken || !draftConfig.tableId || !draftConfig.viewId}
                  onClick={saveDataSource}
                  type="button"
                >
                  {copy.continueButton}
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {activeConfig ? (
          <>
            <section className="org-preview-card">
              <div className="org-search">
                <input
                  className="org-search__input"
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder={copy.searchPlaceholder}
                  type="text"
                  value={searchTerm}
                />
                {searchTerm.trim() ? (
                  <div className="org-search__dropdown">
                    {searchResults.length ? (
                      searchResults.map((result) => (
                        <button
                          className="org-search__item"
                          key={result.id}
                          onClick={() => jumpToNode(result.id)}
                          type="button"
                        >
                          <strong>{result.name}</strong>
                          <span>
                            {result.title} / {result.department}
                          </span>
                        </button>
                      ))
                    ) : (
                      <div className="org-search__empty">{copy.noSearchResults}</div>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="org-toolbar">
                <button className="org-toolbar__button" onClick={restoreDefaultExpand} type="button">
                  {copy.restoreExpand}
                </button>
                <button className="org-toolbar__button" onClick={() => zoomTo(scale + 0.1)} type="button">
                  {copy.zoomIn}
                </button>
                <button className="org-toolbar__button" onClick={() => zoomTo(scale - 0.1)} type="button">
                  {copy.zoomOut}
                </button>
                <button className="org-toolbar__button" onClick={resetView} type="button">
                  {copy.reset}
                </button>
                <button className="org-toolbar__button" onClick={fitToScreen} type="button">
                  {copy.fitToScreen}
                </button>
                {!standaloneMode ? (
                  <>
                    <button className="org-toolbar__button org-toolbar__button--primary" onClick={enterFullscreen} type="button">
                      {copy.enterFullscreen}
                    </button>
                    <button className="org-toolbar__button" onClick={exitFullscreen} type="button">
                      {copy.exitFullscreen}
                    </button>
                  </>
                ) : null}
              </div>

              {data ? (
                <div
                  className={`org-chart-viewport ${isDragging ? 'org-chart-viewport--dragging' : ''}`}
                  onPointerCancel={stopDragging}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={stopDragging}
                  onWheel={handleViewportWheel}
                  ref={viewportRef}
                >
                  <div className="org-chart-canvas" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` }}>
                    <div className="org-chart" key={renderVersion} ref={contentRef}>
                      <OrgCard
                        copy={copy}
                        depth={0}
                        expandedIds={expandedIds}
                        focusedNodeId={focusedNodeId}
                        node={data}
                        onToggle={toggleNode}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="org-preview-card__empty">{copy.noData}</div>
              )}
            </section>
          </>
        ) : null}
      </section>
    </main>
  );
};
