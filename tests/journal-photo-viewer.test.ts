import assert from "node:assert/strict";
import { test } from "node:test";
import type { Memory } from "../src/features/home/types/home-types.ts";
import type { PhotoSelection } from "../src/features/home/utils/photo-viewer-geometry.ts";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";

type Node = { type: unknown; props: Record<string, unknown> };
function nodes(value: unknown, type: string): Node[] {
  if (Array.isArray(value)) return value.flatMap((child) => nodes(child, type));
  if (!value || typeof value !== "object" || !("props" in value)) return [];
  const node = value as Node;
  return [
    ...(node.type === type ? [node] : []),
    ...nodes(node.props.children, type),
  ];
}

function harness() {
  let cursor = 0;
  let effectIndex = 0;
  let timerId = 0;
  const state: unknown[] = [];
  const timers = new Map<number, () => void>();
  const dependencies: unknown[][] = [];
  const cleanups: (() => void)[] = [];
  let effects: (() => void)[] = [];
  let changePage: (index: number) => void = () => {};
  const memories: Memory[] = ["first", "second"].map((id) => ({
    id, photo: `file:///${id}.jpg`, destination: "Đà Lạt", text: "",
  }));
  const selections: PhotoSelection[] = memories.map((memory) => ({
    id: memory.id,
    uri: `file:///${memory.id}.jpg`,
    size: { width: 1200, height: 900 },
    origin: { x: 0, y: 0, width: 100, height: 100 },
  }));
  const tokens = tripModuleLoader()<typeof import("../src/theme/tokens.ts")>(
    "src/theme/tokens.ts",
  );
  const load = tripModuleLoader({
    react: {
      useState(initial: unknown) {
        const index = cursor++;
        if (!(index in state)) state[index] = typeof initial === "function"
          ? (initial as () => unknown)() : initial;
        return [state[index], (value: unknown) => {
          state[index] = typeof value === "function"
            ? (value as (previous: unknown) => unknown)(state[index]) : value;
        }];
      },
      useRef(initial: unknown) {
        const index = cursor++;
        return (state[index] ??= { current: initial });
      },
      useEffect(callback: () => (() => void) | void, deps: unknown[]) {
        const index = effectIndex++;
        if (!dependencies[index] || deps.some((value, i) =>
          !Object.is(value, dependencies[index][i]))) {
          effects.push(() => {
            cleanups[index]?.();
            cleanups[index] = callback() ?? (() => {});
          });
          dependencies[index] = deps;
        }
      },
    },
    "react/jsx-runtime": {
      jsx: (type: unknown, props: unknown) => ({ type, props }),
      jsxs: (type: unknown, props: unknown) => ({ type, props }),
    },
    "react-native": {
      ActivityIndicator: "Spinner", Modal: "Modal", View: "View",
      Pressable: "Pressable", Platform: { OS: "web" },
      StyleSheet: { create: (value: unknown) => value, absoluteFill: {} },
      useWindowDimensions: () => ({ width: 390, height: 844 }),
    },
    "expo-image": { Image: "Image" },
    "expo-status-bar": { StatusBar: "StatusBar" },
    "react-native-reanimated": { __esModule: true, default: { View: "AnimatedView" } },
    "react-native-gesture-handler": {
      GestureDetector: "GestureDetector", GestureHandlerRootView: "GestureRoot",
    },
    "@/components/ui/app-text": { AppText: "Text" },
    "@/hooks/use-app-theme": { useAppTheme: () => ({ ...tokens, colors: {} }) },
    "@/hooks/use-screen-insets": { useScreenInsets: () => ({ top: 0, bottom: 0 }) },
    "@/hooks/use-i18n": { useI18n: () => ({ locale: "vi" }) },
    "../hooks/use-photo-viewer-keyboard": { usePhotoViewerKeyboard: () => {} },
    "../hooks/use-photo-viewer-motion": {
      usePhotoViewerMotion: (options: { onPageChange: typeof changePage }) => {
        changePage = options.onPageChange;
        return {};
      },
    },
    "../services/journal-photo-actions": {},
    "./photo-viewer-toolbar": {
      PhotoViewerToolbar: "Toolbar", PhotoInfoPanel: "Info", PhotoDeleteConfirmation: "Delete",
    },
  }, {
    setTimeout: (callback: () => void) => {
      timers.set(++timerId, callback);
      return timerId;
    },
    clearTimeout: (id: number) => timers.delete(id),
  });
  const { JournalPhotoViewer } = load<
    typeof import("../src/features/home/components/journal-photo-viewer.tsx")
  >("src/features/home/components/journal-photo-viewer.tsx");
  function render() {
    cursor = 0;
    effectIndex = 0;
    effects = [];
    const tree = JournalPhotoViewer({
      memories, selection: selections[0],
      getSelection: (id) => selections.find((selection) => selection.id === id) ?? null,
      onActiveChange: () => {}, onClose: () => {}, onDelete: () => {},
    });
    effects.forEach((effect) => effect());
    return tree;
  }
  return {
    render,
    changePage: (index: number) => changePage(index),
    elapseDelay: () => {
      const pending = [...timers.values()];
      timers.clear();
      pending.forEach((callback) => callback());
    },
  };
}

test("each photo and retry gets its own spinner delay; loaded photos never retain a spinner", () => {
  const h = harness();
  assert.equal(nodes(h.render(), "Spinner").length, 0);
  h.elapseDelay();
  assert.equal(nodes(h.render(), "Spinner").length, 1);
  h.changePage(1);
  assert.equal(nodes(h.render(), "Spinner").length, 0);
  h.elapseDelay();
  const tree = h.render();
  assert.equal(nodes(tree, "Spinner").length, 1);
  (nodes(tree, "Image")[1].props.onLoad as (event: unknown) => void)({
    source: { url: "file:///second.jpg", width: 1200, height: 900 },
  });
  assert.equal(nodes(h.render(), "Spinner").length, 0);
  h.changePage(0);
  (nodes(h.render(), "Image")[0].props.onError as () => void)();
  const failed = h.render();
  assert.equal(nodes(failed, "Spinner").length, 0);
  (nodes(failed, "Pressable")[0].props.onPress as () => void)();
  assert.equal(nodes(h.render(), "Spinner").length, 0);
  h.elapseDelay();
  assert.equal(nodes(h.render(), "Spinner").length, 1);
});

test("a failed adjacent photo reveals the controls when opened and keeps them visible on return", () => {
  const h = harness();
  const tree = h.render();
  (nodes(tree, "Image")[1].props.onError as () => void)();
  assert.equal(nodes(h.render(), "Toolbar")[0].props.visible, false);
  h.changePage(1);
  assert.equal(nodes(h.render(), "Toolbar")[0].props.visible, true);
  h.changePage(0);
  assert.equal(nodes(h.render(), "Toolbar")[0].props.visible, true);
});

test("a photo failure during a page change still exposes the close controls", () => {
  const h = harness();
  const tree = h.render();
  h.changePage(1);
  (nodes(tree, "Image")[1].props.onError as () => void)();
  assert.equal(nodes(h.render(), "Toolbar")[0].props.visible, true);
});
