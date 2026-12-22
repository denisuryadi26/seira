import { describe, expect, it } from "vitest";

import { formatMentionGroupMembers, resolveMentionGroupChips, type GroupMentionPeer } from "./mention-groups";

const peers: GroupMentionPeer[] = [
  { id: "a", name: "Atlas", section: "Sales" },
  { id: "b", name: "Beacon", section: "Sales" },
  { id: "c", name: "Cipher", section: "Ops" },
  { id: "h", name: "HiddenBot", section: "Sales", hidden: true },
  { id: "p", name: "Ada", person: true },
];

describe("resolveMentionGroupChips", () => {
  it("counts active bots for @room, @all, and @everyone excluding hidden bots and people", () => {
    for (const tag of ["@room", "@all", "@everyone"]) {
      const chips = resolveMentionGroupChips(`hello ${tag}`, peers, "room");
      expect(chips).toEqual([
        { tag, label: tag.slice(1), count: 3, members: ["Atlas", "Beacon", "Cipher"] },
      ]);
      expect(formatMentionGroupMembers(chips[0]!)).toBe(`${tag} (3): Atlas, Beacon, Cipher`);
    }
  });

  it("counts only active bots in a tagged department and deduplicates repeated tags", () => {
    const chips = resolveMentionGroupChips("@Sales please sync with @sales and @Ops", peers, "room");
    expect(chips).toEqual([
      { tag: "@Sales", label: "Sales", count: 2, members: ["Atlas", "Beacon"] },
      { tag: "@Ops", label: "Ops", count: 1, members: ["Cipher"] },
    ]);
  });

  it("ignores group mentions when everyone is disabled or when a peer shares the tag name", () => {
    expect(resolveMentionGroupChips("@room @Sales", peers, false)).toEqual([]);
    const withRoomBot: GroupMentionPeer[] = [...peers, { id: "r", name: "room" }];
    expect(resolveMentionGroupChips("@room", withRoomBot, "room")).toEqual([]);
  });
});
