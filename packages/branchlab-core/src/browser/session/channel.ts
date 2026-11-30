/**
 * Structured-clone transport for the seat projection feed. A `MessageChannel` carries the 04 §11
 * messages between the session controller (engine host) and a seat view, exactly as a dedicated
 * worker's port would: every message is copied, asynchronous and ordered.
 */
import { FeedHost, FeedMirror } from "./feed.ts";
import type { ClientMessage, FeedPort, FeedSource, HostMessage, MirrorOptions } from "./feed.ts";

/** Adapt a platform MessagePort to the feed's port contract. */
export function portFeed<In, Out>(port: MessagePort): FeedPort<In, Out> {
  const adapter: FeedPort<In, Out> = {
    postMessage: (message) => port.postMessage(message),
    onmessage: null,
  };
  port.onmessage = (event: MessageEvent<In>) => adapter.onmessage?.({ data: event.data });
  return adapter;
}

export interface FeedChannel {
  readonly mirror: FeedMirror;
  close(): void;
}

/** Open one channel for one branch view: a host on one port, the view's mirror on the other. */
export function openFeedChannel(source: FeedSource, branchId: string, options: MirrorOptions): FeedChannel {
  const channel = new MessageChannel();
  const host = new FeedHost(source, portFeed<ClientMessage, HostMessage>(channel.port1));
  const mirror = new FeedMirror(portFeed<HostMessage, ClientMessage>(channel.port2), branchId, options);
  return {
    mirror,
    close: () => {
      mirror.close();
      host.close();
      channel.port1.close();
      channel.port2.close();
    },
  };
}
