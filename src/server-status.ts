import { resolve } from "node:path";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  type Channel,
  type Client,
  type GuildTextBasedChannel,
} from "discord.js";
import { config } from "./config.js";
import { database } from "./database.js";
import { fetchSessionServerStats, type SessionServerStats } from "./session-announcement.js";

export const SERVER_STATUS_CHANNEL_ID = "1573465095252480110";
export const SERVER_STATUS_REFRESH_INTERVAL_MS = 15_000;

const SESSION_IMAGE = "CSRP-Session.png";
const QUICK_JOIN_WEB_LINK = "https://www.roblox.com/games/start?placeId=2534724415&launchData=%7B%22psCode%22%3A%22CaliStRp%22%7D";
let lastPostedStats: SessionServerStats | undefined;

function isGuildTextChannel(channel: Channel | null): channel is GuildTextBasedChannel {
  return channel !== null
    && channel.isTextBased()
    && !channel.isDMBased()
    && channel.guildId === config.guildId;
}

function statusValue(stats: SessionServerStats, value: (available: Extract<SessionServerStats, { available: true }>) => string): string {
  return stats.available ? value(stats) : "--";
}

function statusSection(
  title: string,
  description: string,
  buttonId: string,
  value: string,
): SectionBuilder {
  return new SectionBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${title}**\n${description}`))
    .setButtonAccessory(
      new ButtonBuilder()
        .setCustomId(`server-status:${buttonId}`)
        .setLabel(value)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true),
    );
}

function isUnknownMessageError(error: unknown): boolean {
  return typeof error === "object"
    && error !== null
    && "code" in error
    && error.code === 10008;
}

export function createServerStatusContainer(
  stats: SessionServerStats,
  bannerUrl: string,
): ContainerBuilder {
  const quickJoin = new ButtonBuilder()
    .setLabel("Quick Join")
    .setStyle(ButtonStyle.Link)
    .setURL(QUICK_JOIN_WEB_LINK);

  return new ContainerBuilder()
    .setAccentColor(0x4569a8)
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder()
        .setURL(bannerUrl)
        .setDescription("California State Roleplay session banner"),
    ))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent([
      "## Sessions",
      "California State Roleplay operates on scheduled sessions organized by Management. Please wait for an official session announcement before joining.",
    ].join("\n")))
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Large))
    .addSectionComponents(statusSection(
      "Players",
      "How many players are currently in-game.",
      "players",
      statusValue(stats, (value) => `${value.currentPlayers}/${value.maxPlayers}`),
    ))
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addSectionComponents(statusSection(
      "Queue",
      "How many players are waiting in the queue.",
      "queue",
      statusValue(stats, (value) => String(value.queueCount)),
    ))
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addSectionComponents(statusSection(
      "Staff",
      "Moderators, co-owners, and administrators currently in-game.",
      "staff",
      statusValue(stats, (value) => String(value.staffCount)),
    ))
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(quickJoin))
}

function createServerStatusMessage(stats: SessionServerStats) {
  return {
    flags: ["IsComponentsV2"] as const,
    components: [createServerStatusContainer(
      stats,
      `attachment://${SESSION_IMAGE}`,
    )],
    files: [new AttachmentBuilder(resolve(process.cwd(), "assets", SESSION_IMAGE), { name: SESSION_IMAGE })],
    allowedMentions: { parse: [] },
  };
}

async function updateServerStatusPanel(client: Client, stats: SessionServerStats): Promise<void> {
  const channel = await client.channels.fetch(SERVER_STATUS_CHANNEL_ID);
  if (!isGuildTextChannel(channel)) {
    throw new Error(`Server status channel ${SERVER_STATUS_CHANNEL_ID} is not a guild text channel.`);
  }

  const saved = database.prepare("SELECT message_id, channel_id FROM server_status_panel WHERE singleton = 1").get() as
    | { message_id: string; channel_id: string }
    | undefined;
  if (!saved) {
    const message = await channel.send(createServerStatusMessage(stats));
    database.prepare(`
      INSERT INTO server_status_panel (singleton, message_id, channel_id)
      VALUES (1, ?, ?)
    `).run(message.id, channel.id);
    lastPostedStats = stats;
    return;
  }

  if (lastPostedStats && JSON.stringify(lastPostedStats) === JSON.stringify(stats)) return;
  if (saved.channel_id !== channel.id) {
    throw new Error(`Saved server status panel channel ${saved.channel_id} does not match configured channel ${channel.id}.`);
  }
  try {
    const message = await channel.messages.fetch(saved.message_id);
    const attachments = [...message.attachments.values()];
    const banner = attachments.find((attachment) => attachment.name === SESSION_IMAGE);
    await message.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [createServerStatusContainer(stats, banner?.url ?? `attachment://${SESSION_IMAGE}`)],
      allowedMentions: { parse: [] },
      attachments: banner ? [{ id: banner.id }] : [],
      files: banner ? [] : [
        new AttachmentBuilder(resolve(process.cwd(), "assets", SESSION_IMAGE), { name: SESSION_IMAGE }),
      ],
    });
  } catch (error) {
    if (!isUnknownMessageError(error)) throw error;
    const message = await channel.send(createServerStatusMessage(stats));
    database.prepare(`
      UPDATE server_status_panel
      SET message_id = ?, channel_id = ?
      WHERE singleton = 1
    `).run(message.id, channel.id);
  }
  lastPostedStats = stats;
}

export async function refreshServerStatus(client: Client, fetcher: typeof fetch = fetch): Promise<void> {
  const stats = await fetchSessionServerStats(fetcher);
  await updateServerStatusPanel(client, stats);
}

export function startServerStatusRefresh(client: Client): NodeJS.Timeout {
  let refreshInProgress = false;
  const refresh = () => {
    if (refreshInProgress) return;
    refreshInProgress = true;
    void refreshServerStatus(client)
      .catch((error: unknown) => console.error("Could not refresh the server status panel:", error))
      .finally(() => {
        refreshInProgress = false;
      });
  };

  refresh();
  const timer = setInterval(refresh, SERVER_STATUS_REFRESH_INTERVAL_MS);
  timer.unref();
  return timer;
}
