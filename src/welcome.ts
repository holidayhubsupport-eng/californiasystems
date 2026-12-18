import type {
  Channel,
  Client,
  GuildMember,
  GuildTextBasedChannel,
} from "discord.js";
import { config } from "./config.js";

export const WELCOME_REGULATIONS_URL =
  "https://discord.com/channels/1237079543299309578/1573464378727202888";

export function createWelcomeMessage(memberId: string): string {
  return `*Welcome to **California State Roleplay**! <@${memberId}>, please make sure that you check out our regulations, which can be found **[here](${WELCOME_REGULATIONS_URL})** before you engage with our community!*`;
}

function isGuildTextChannel(channel: Channel | null, guildId: string): channel is GuildTextBasedChannel {
  return channel !== null
    && channel.isTextBased()
    && !channel.isDMBased()
    && channel.guildId === guildId;
}

export async function sendWelcomeMessage(client: Client, member: GuildMember): Promise<void> {
  let channel: GuildTextBasedChannel | null = null;

  if (config.welcomeChannelId) {
    const configuredChannel = await client.channels.fetch(config.welcomeChannelId);
    if (isGuildTextChannel(configuredChannel, member.guild.id)) {
      channel = configuredChannel;
    }
  } else {
    const systemChannel = member.guild.systemChannel;
    if (systemChannel && isGuildTextChannel(systemChannel, member.guild.id)) {
      channel = systemChannel;
    }
  }

  if (!channel) {
    throw new Error(
      config.welcomeChannelId
        ? `Configured welcome channel ${config.welcomeChannelId} is not a text channel in the configured server.`
        : "The configured server does not have an available system channel for welcome messages.",
    );
  }

  await channel.send(createWelcomeMessage(member.id));
}
