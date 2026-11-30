/**
 * Browser session layer: the session store read through useSyncExternalStore, the one command
 * gateway, Daily selection and file adapters.
 */
export { QUOTA_WARNING_FRACTION, SOFT_LIMIT_BYTES, SessionStore, restoreRun, verifyTree } from "./store.ts";
export type {
  BranchSnapshot, BranchSummary, DecisionLabel, Durability, Entered, ExportFile, ImportOutcome, ImportPreview, Recovery, RunSnapshot, RunSummary,
  SessionDeps, StartRequest, StorageMode, StorageStatus, StoreSnapshot,
} from "./store.ts";
export { CommandGateway, IN_PROCESS_ENGINE } from "./gateway.ts";
export type { EngineAdapter, GatewayResult } from "./gateway.ts";
export { chooseDaily, dailyEditionDigest, dailyIndex, dailyItem, findDailyPair, utcDateOf } from "./daily.ts";
export type { DailyChoice, DailyPair } from "./daily.ts";
export { FEED_PROTOCOL, FeedHost, FeedMirror, applyChanges, diffState, feedState } from "./feed.ts";
export type { ClientMessage, FeedChange, FeedClock, FeedInput, FeedPort, FeedSource, FeedState, HostMessage, MirrorSnapshot, MirrorStatus } from "./feed.ts";
export { openFeedChannel, portFeed } from "./channel.ts";
export type { FeedChannel } from "./channel.ts";
