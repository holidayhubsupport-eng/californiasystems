# California State Roleplay bot

Discord.js bot for California State Roleplay. Discord panels and bot-generated
messages use Discord Components V2 and carry consistent CSRP branding. Discord
command/action logs continue to route to their configured channels. 911
reports/calls go only to their dedicated channel.

## Setup

1. Install Node.js 24 or newer.
2. Run `npm install`.
3. Fill in the provided `.env` with the bot token, application ID, server ID,
   log channel IDs, application review/results channel IDs, webhook secret, and
   optional ERLC server key, ticket staff role, port, and database path.
4. In the Discord Developer Portal, enable the **Server Members Intent** and
   **Message Content Intent**. Invite the bot with `bot` and `applications.commands`
   scopes and grant it View Channels, Send Messages, Read Message History,
   View Audit Log, Manage Channels, Manage Messages, Manage Roles, Manage
   Nicknames, Kick Members, Ban Members, and Moderate Members as needed by enabled commands.
5. Run `npm run register` to register the guild slash commands, then `npm run dev`
   for development or `npm run build && npm start` for production.

The bot and live status card remain available only while this machine is running
and connected to the internet; this setup does not use a hosted runtime.

The webhook receiver accepts authenticated JSON `POST` requests at
`/erlc/events`. Send `Authorization: Bearer <WEBHOOK_SECRET>` and a JSON object
with an `event` string plus optional `is911` boolean and `details` string. Calls
marked `is911: true` are routed exclusively to the 911 channel. Other ER:LC
webhook events are stored locally but no longer posted to Discord. Keep the
secret private, use HTTPS through a trusted reverse proxy for internet-facing
traffic, and connect only an authorized game-side integration; this bot does
not automate or scrape the game client.

The `.env` file is local-only and ignored by Git. Set `WEBHOOK_SECRET` to a
random value with at least 32 characters. `LOG_CHANNEL_ID` and
`ERLC_911_CHANNEL_ID` must be distinct text channels in the configured server.
`APPLICATION_REVIEW_CHANNEL_ID` and `APPLICATION_RESULTS_CHANNEL_ID` default
to `1573910638202200104` and `1573466220982706327`.
Punishment cards go to `PUNISHMENT_CHANNEL_ID` (default
`1573484685948883024`); punishment command logs go to
`PUNISHMENT_LOG_CHANNEL_ID` (default `1573486551147741356`).
Set `COMMAND_LOG_CHANNEL_ID` to the channel for all slash-command usage and
command action logs other than punishment commands, which use the dedicated
punishment log channel. Each slash command produces one entry with its action
details combined; shift-panel button actions also produce a single command-log
entry without a duplicate generic button entry. Moderation-event posts are
disabled; moderation slash commands remain in their configured command log.
`MODERATION_LOG_CHANNEL_ID` is accepted for compatibility but is not used.
Optional message, member, channel, role, voice, and emoji category IDs remain
accepted for compatibility, but those activity logs are no longer posted to
Discord. Such events remain in the local database. Unset category IDs fall back
to `LOG_CHANNEL_ID`.
Set `SESSION_POLL_CHANNEL_ID` and `SESSION_ANNOUNCEMENT_CHANNEL_ID` to the
channels that should receive polls and session-start posts.
Optionally set `WELCOME_CHANNEL_ID` to the channel that should receive member
welcome messages. If unset, the server's configured system channel is used.
Optionally set `TICKET_STAFF_ROLE_ID` so that role can view newly created tickets.
Set `ERLC_SERVER_KEY` in `.env` to show live ER:LC player and queue counts in
session announcements. Keep this key private and never paste it into source
control or chat.

## Support tickets

Administrators can use `/ticket-panel` to post the CSRP support entry point.
Members click **Support**, choose General Support, Report, Partnership, or
Community Support from a dropdown, and answer one issue-description prompt.
The bot creates a private ticket with an organized request card and pings the
assigned support role. Staff can claim or unclaim tickets and close them;
Community Support tickets do not have an escalation button. Escalating a
General Support ticket pings the Management Team. Closing asks for a reason
and offers **Keep Open** or **Close Ticket**; confirmation saves a plain-text
transcript to channel `1571252280399892540` before removing the ticket channel.
The `/close` command uses the same confirmation flow. Staff can also manage
tickets with `/claim` and `/add`.

## Moderator applications

Administrators can use `/app-open` in the channel where the application panel
should appear. Applicants use its dropdown to choose Staff or Public Relations,
then answer that application's questions in DMs. Answers are sent to the
configured review channel, where reviewers can accept or deny with a required
reason. The matching result image and decision are posted in the results
channel and sent to the applicant by DM when possible. Accepted applicants
receive a unique `MA-######` request ID.
`/app-close` disables the current panel and prevents new applications;
applications already in progress can still be submitted. The bot needs the
Direct Messages intent enabled to receive answers. To replace a panel created
by an older bot version, run `/app-close` and then `/app-open` to post the new
Staff/Public Relations dropdown.

## Guidelines panel

Administrators can use `/guidelines` to post the public Components V2 guidelines
panel in the current channel. The Discord and in-game regulation buttons open
private, paginated views. The panel also links to Discord's Terms of Service and
Roblox's Terms of Use. Banned weapons, vehicles, and roleplays remain marked
“Coming soon” until their lists are provided. The in-game source ends with an
unfinished `10.6` entry, so that incomplete entry is omitted rather than
inventing a rule. `assets/CSRP-Guidelines.png` currently contains a copy of the
existing poll artwork as a temporary banner; replace that dedicated file with
the supplied guidelines artwork without changing the poll banner.

## Logging and privacy

Discord activity posts are limited to the configured category events: role
creation/deletion and role assignment, channel creation/deletion, member
join/leave, voice join/leave, emoji creation/deletion, and message
edit/delete (including bulk deletion). These posts use the audit banner and are
routed to their configured category channels. New message creation, role
removal, channel/member/emoji updates, bans, moderation actions, and all other
unlisted activity remain suppressed from Discord. Slash-command usage and
configured punishment, ticket, role, and moderation command logs continue to
post normally; moderation-event posts themselves are not gateway-audit posts.
Game-event routing is unchanged: 911 calls go only to their dedicated channel,
and non-911 game events remain stored locally without Discord posts.
Discord only exposes events available to the bot's enabled gateway intents and
server permissions; it cannot see private messages or ephemeral responses, and
does not provide every action or actor detail as a gateway event. Message
content is retained in the local SQLite database. Messages and reactions in the
dedicated 911 channel are not copied to the general audit channel.
Restrict access to both channels and the database, and follow your community's
notice and retention rules.

The visible slash-command families from the screenshots are registered,
including 911, ticket, moderation, application, callsign, staff-record, LOA,
role, session, and queue commands. `/session-vote` posts a 6-vote interactive
poll with the supplied banner images, custom emojis, and a voter list. Reaching
six votes automatically posts a Components V2 session announcement with the
session banner and footer, player and queue counts in `current/max` format
when `ERLC_SERVER_KEY` is configured, and one dropdown containing Quick Join
and session-ping opt-in/opt-out choices. Session announcement counts refresh
every minute, with a relative “Last updated” timestamp. A separate branded live
status card is maintained in channel `1573465095252480110`, with right-aligned
button-style counters for players, queue, and in-game staff. The bot checks the
ER:LC API every 15 seconds and edits the card only when a displayed count
changes. Its staff count includes current in-game players whose ER:LC
permissions identify them as moderators, co-owners, or administrators. The
ER:LC event webhook does not currently send player-join events, so API polling
is required to detect joins; count changes appear within the next polling
interval. The poll pings the Session Ping and
Community Member roles; session-start announcements ping the Session Ping role.
`/session-start` posts the same live server-status card and session banner as a
six-vote poll and is included in the once-per-minute status refresh.
Session-end posts use the same branded banner/footer layout and include a
dropdown to opt into the Session Ping role for future notifications. Refresh
edits do not send additional pings, and the announcement does not include staff
counts. Only members with role
`1573500103459741726` can run session commands; voting remains open to everyone.
Shift responses are public. Staff use `/shift-management` for the clock-in/out
panel and `/shift-leadership` for the single-message weekly hours leaderboard.
Weekly totals reset Sunday at midnight Pacific; individual shift records remain
available for history. Clocking in grants role `1483518371227238564`, and
clocking out removes it. `/shift-admin` provides active shifts, force clock-out,
history, and minute deductions from completed shifts, and requires Internal
Affairs role `1445540175341158611`; the management panel requires Staff role
`1445540284405645453`. The bot needs
Manage Roles, with the on-shift and Session Ping roles below its highest role.
`/punish` posts a Components V2 staff card with a unique random 8-digit ID and
privately confirms that ID to the issuer. Verbal Warning, Written Warning,
Strike, and Suspension punishments expire two calendar months after issuance;
Termination has no expiration.
Never put bot tokens, server keys, or webhook secrets in source control or chat.
