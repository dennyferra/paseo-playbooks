import { useTranslation, useWorkspace, useWorkspaces, type PluginSidebarViewProps, type WorkspaceRef } from "@getpaseo/plugin/client";
import { useEffect } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { messages } from "./i18n";
import { useOverview, type OverviewStore } from "./overview-store";
import { sidebarGroup, sidebarGroups } from "./playbook-sidebar-state";

type Theme = PluginSidebarViewProps["theme"];

function SidebarRow({ title, detail, selected, onPress, theme }: {
  title: string; detail?: string | null; selected?: boolean; onPress(): void; theme: Theme;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 28, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 5,
        justifyContent: "center", backgroundColor: selected || pressed ? theme.colors.surface2 : "transparent",
      })}
    >
      <Text numberOfLines={1} style={{ color: theme.colors.foreground, fontSize: 12, lineHeight: 16 }}>{title}</Text>
      {detail ? <Text numberOfLines={1} style={{ color: theme.colors.foregroundMuted, fontSize: 11, lineHeight: 14 }}>{detail}</Text> : null}
    </Pressable>
  );
}

function WorkspaceRow({ reference, view }: { reference: WorkspaceRef; view: PluginSidebarViewProps }) {
  const workspace = useWorkspace(reference);
  if (!workspace) return null;
  return <SidebarRow
    theme={view.theme} title={workspace.title || workspace.name} detail={workspace.indicatorLabel}
    selected={view.active.workspace?.key === reference.key}
    onPress={() => view.navigation.openWorkspace(reference)}
  />;
}

export function PlaybookSidebar({ store, openRun, ...view }: PluginSidebarViewProps & {
  store: OverviewStore;
  openRun(runId: string): void;
}) {
  const { t } = useTranslation(messages);
  const { runs, error } = useOverview(store);
  useEffect(() => store.watchRuns(), [store]);
  const workspaces = useWorkspaces({ where: (workspace) => !workspace.background, orderBy: "name" });
  const orderedRuns = [...(runs ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const { theme } = view;
  const heading = { color: theme.colors.foregroundMuted, fontSize: 12, fontWeight: "600" as const, paddingHorizontal: 10 };

  return (
    <ScrollView contentContainerStyle={{ padding: 6, gap: 8 }}>
      {error || !runs ? <Text accessibilityLiveRegion="polite" style={heading}>{error ? t("sidebar.loadFailed") : t("common.loading")}</Text> : null}
      {sidebarGroups.map((group) => {
        const members = orderedRuns.filter((run) => sidebarGroup(run) === group);
        if (!members.length) return null;
        const label = t(`sidebar.${group}`);
        return (
          <View key={group}>
            <Text accessibilityRole="header" style={heading}>{label}</Text>
            {members.map((run) => (
              <SidebarRow key={run.id} theme={theme} title={run.name || run.title || run.playbook.title}
                detail={`${run.playbook.title} · ${label}`}
                onPress={() => { openRun(run.id); view.dismiss(); }}
              />
            ))}
          </View>
        );
      })}
      {workspaces.length > 0 && (
        <View>
          <Text accessibilityRole="header" style={heading}>{t("sidebar.workspaces")}</Text>
          {workspaces.map((reference) => <WorkspaceRow key={reference.key} reference={reference} view={view} />)}
        </View>
      )}
    </ScrollView>
  );
}
