import type { PluginClientContext } from "@getpaseo/plugin/client";
import { messages } from "./client/i18n";
import { contributeHeaderButtons } from "./client/header";
import { PlaybooksScreen, PlaybooksSidebarItem, SCREEN_ID } from "./client/overview";
import { createOverviewStore } from "./client/overview-store";
import { PlaybookSidebar } from "./client/playbook-sidebar";
import { PlaybooksPanel } from "./client/panel";
import { contributeWorkspaceBadges } from "./client/workspace-badge-items";

export default function contribute(client: PluginClientContext) {
  client.addWorkspacePanel({
    id: "playbooks",
    title: messages.message("title"),
    icon: "Workflow",
    locations: ["explorer", "workspace"],
    Component: PlaybooksPanel,
  });
  client.addCommandCenterItem({
    id: "open-playbooks",
    title: messages.message("openCommand"),
    icon: "Workflow",
    keywords: ["playbook", "run", "gate"],
    context: "workspace",
    onSelect({ openPanel }) {
      openPanel("playbooks", { location: "explorer" });
    },
  });
  // Every workspace's runs on one screen, opened from a sidebar row badged with the gates waiting.
  // The sidebar and overview share one store for run and gate updates.
  const store = createOverviewStore(client);
  const screen = client.addScreen({
    id: SCREEN_ID,
    title: messages.message("title"),
    Component: (props) => <PlaybooksScreen key={props.params.runId ?? ""} {...props} store={store}
      openAllRuns={() => client.openScreen({ screenId: SCREEN_ID })} />,
  });
  const sidebar = client.addSidebarHeaderItem({
    id: "playbooks",
    title: messages.message("title"),
    Component: (props) => <PlaybooksSidebarItem {...props} store={store} />,
  });
  const sidebarView = client.addSidebarView({
    id: "playbooks",
    title: messages.message("title"),
    Component: (props) => <PlaybookSidebar {...props} store={store}
      openRun={(runId) => client.openScreen({ screenId: SCREEN_ID, params: { runId } })} />,
  });
  const headers = contributeHeaderButtons(client);
  const badges = contributeWorkspaceBadges(client, store);
  return () => {
    headers();
    badges();
    sidebarView();
    sidebar();
    screen();
    store.dispose();
  };
}
