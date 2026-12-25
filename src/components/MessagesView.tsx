import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCheck,
  Flag,
  Image as ImageIcon,
  MessageSquare,
  Send,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  doc,
} from 'firebase/firestore';
import { ChatMessage, ChatThread, ModerationIncident } from '../types/marketplace';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  fetchMyIncidents,
  fetchUserThreads,
  sendModeratedMessage,
  submitModerationAppeal,
  submitReport,
} from '../lib/marketplaceService';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../lib/format';
import { realtime } from '../lib/realtime';
import { ImageUploader } from './ImageUploader';

interface MessagesViewProps {
  initialThreadId?: string | null;
}

export function MessagesView({ initialThreadId }: MessagesViewProps) {
  const { user, profile, authReady, signInWithGoogle } = useAuth();
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThread, setActiveThread] = useState<ChatThread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [incidents, setIncidents] = useState<ModerationIncident[]>([]);
  const [text, setText] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [showUploader, setShowUploader] = useState(false);
  const [sending, setSending] = useState(false);
  const [warning, setWarning] = useState('');
  const [appealNote, setAppealNote] = useState('');
  const [appealMsg, setAppealMsg] = useState('');

  useEffect(() => {
    if (!authReady || !user) return;
    void fetchUserThreads(user.uid).then((list) => {
      setThreads(list);
      if (initialThreadId) {
        const match = list.find((t) => t.id === initialThreadId);
        if (match) setActiveThread(match);
      } else if (list.length > 0 && !activeThread) {
        setActiveThread(list[0]);
      }
    });
    void fetchMyIncidents(user.uid).then(setIncidents);
  }, [authReady, user, initialThreadId]);

  useEffect(() => {
    if (!authReady || !user || !activeThread) return;
    const threadId = activeThread.id;
    realtime.subscribeRoom(`thread:${threadId}`);

    const path = `threads/${threadId}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as ChatMessage));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    const unsubWs = realtime.on('chat:message', (payload) => {
      if (payload.threadId === threadId && payload.message) {
        const incoming = payload.message as ChatMessage;
        setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
      }
    });

    return () => {
      unsub();
      unsubWs();
      realtime.unsubscribeRoom(`thread:${threadId}`);
    };
  }, [authReady, user, activeThread]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-4">
        <MessageSquare className="w-10 h-10 mx-auto text-stone-400" />
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-zinc-100">
          Official Marketplace Inbox
        </h1>
        <p className="text-sm text-stone-600 dark:text-zinc-400">
          Sign in to communicate securely with buyers and sellers. Automated safeguards block phone numbers and off-platform payment links.
        </p>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white"
        >
          Sign in to view messages
        </button>
      </div>
    );
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || (!text.trim() && imageUrls.length === 0)) return;
    if (activeThread.blockedBy) {
      setWarning('This conversation is blocked.');
      return;
    }
    setWarning('');
    setSending(true);
    try {
      const res = await sendModeratedMessage({
        thread: activeThread,
        senderId: user.uid,
        senderName: profile?.displayName || user.displayName || 'Member',
        text: text.trim(),
        imageUrl: imageUrls[0],
      });
      if (res.moderation.status === 'blocked') {
        setWarning(res.moderation.reason);
        void fetchMyIncidents(user.uid).then(setIncidents);
      } else {
        if (res.moderation.status === 'flagged') {
          setWarning(res.moderation.reason);
        }
        setText('');
        setImageUrls([]);
        setShowUploader(false);
      }
    } catch (err) {
      setWarning(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleBlock = async () => {
    if (!activeThread) return;
    try {
      await updateDoc(doc(db, 'threads', activeThread.id), {
        blockedBy: activeThread.blockedBy ? '' : user.uid,
        lastMessageAt: serverTimestamp(),
      });
      setActiveThread({
        ...activeThread,
        blockedBy: activeThread.blockedBy ? '' : user.uid,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `threads/${activeThread.id}`);
    }
  };

  const handleReportThread = async () => {
    if (!activeThread) return;
    await submitReport({
      reporterId: user.uid,
      targetType: 'chat',
      targetId: activeThread.id,
      targetLabel: activeThread.listingTitle,
      reason: 'Suspicious chat behavior or off-platform solicitation',
    });
    setWarning('Conversation reported to the BazarPk moderation team.');
  };

  const handleAppeal = async (incidentId: string) => {
    if (!appealNote.trim()) return;
    await submitModerationAppeal(incidentId, appealNote.trim());
    setAppealNote('');
    setAppealMsg('Appeal submitted for human moderation review.');
    void fetchMyIncidents(user.uid).then(setIncidents);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="border-b border-stone-200 dark:border-zinc-800 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-zinc-100">
            Messages
          </h1>
          <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1">
            Protected real-time chat. External phone numbers, WhatsApp, emails, and payment links are restricted.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[520px]">
        {/* Thread list */}
        <aside className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-stone-200 dark:border-zinc-800 text-xs font-semibold text-stone-600 dark:text-zinc-400">
            Conversations ({threads.length})
          </div>
          {threads.length === 0 ? (
            <p className="p-6 text-sm text-stone-500 dark:text-zinc-400 text-center">
              Open any listing and click “Message seller” to start a protected chat.
            </p>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-zinc-800 overflow-y-auto">
              {threads.map((thr) => {
                const otherName = thr.buyerId === user.uid ? thr.sellerName : thr.buyerName;
                const active = activeThread?.id === thr.id;
                return (
                  <button
                    key={thr.id}
                    type="button"
                    onClick={() => setActiveThread(thr)}
                    className={`w-full text-left px-4 py-3.5 hover:bg-stone-50 dark:hover:bg-zinc-800/60 transition-colors ${
                      active ? 'bg-emerald-50/70 dark:bg-emerald-950/30' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
                        {otherName}
                      </span>
                      <span className="text-[11px] text-stone-500 dark:text-zinc-400 shrink-0">
                        {formatDateTime(thr.lastMessageAt)}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-800 dark:text-emerald-400 truncate mt-0.5">
                      {thr.listingTitle}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-zinc-400 truncate mt-1">
                      {thr.lastMessage}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Active chat pane */}
        <section className="lg:col-span-8 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl flex flex-col overflow-hidden">
          {!activeThread ? (
            <div className="flex-1 flex items-center justify-center p-10 text-sm text-stone-500 dark:text-zinc-400">
              Select a conversation to view messages.
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
                    {activeThread.buyerId === user.uid ? activeThread.sellerName : activeThread.buyerName}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-zinc-400 truncate">
                    {activeThread.listingTitle}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleReportThread()}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1"
                  >
                    <Flag className="w-3.5 h-3.5" /> Report
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBlock()}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1"
                  >
                    <Ban className="w-3.5 h-3.5" /> {activeThread.blockedBy ? 'Unblock' : 'Block'}
                  </button>
                </div>
              </div>

              <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[380px] scrollbar-thin">
                {messages.length === 0 ? (
                  <p className="text-xs text-stone-500 dark:text-zinc-400 text-center py-8">
                    Ask about condition, inspection location, or courier availability. Never share phone numbers or IBANs.
                  </p>
                ) : (
                  messages.map((m) => {
                    const mine = m.senderId === user.uid;
                    return (
                      <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[78%] rounded-xl px-4 py-2.5 text-sm ${
                            mine
                              ? 'bg-emerald-800 text-white'
                              : 'bg-stone-100 dark:bg-zinc-800 text-stone-900 dark:text-zinc-100'
                          }`}
                        >
                          {m.imageUrl && (
                            <img
                              src={m.imageUrl}
                              alt="Shared attachment"
                              referrerPolicy="no-referrer"
                              className="max-w-xs rounded-lg mb-2"
                            />
                          )}
                          <p className="whitespace-pre-wrap break-words">{m.text}</p>
                          {m.moderationStatus === 'flagged' && (
                            <p className="text-[11px] mt-1 opacity-90 underline">
                              Safety note: keep transactions on BazarPk
                            </p>
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-1 text-[11px] text-stone-400">
                          <span>{formatDateTime(m.createdAt)}</span>
                          {mine && <CheckCheck className="w-3 h-3" />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {warning && (
                <div className="mx-4 mb-2 px-3.5 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{warning}</span>
                </div>
              )}

              {showUploader && (
                <div className="px-4 py-3 border-t border-stone-100 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950">
                  <ImageUploader
                    purpose="chat"
                    urls={imageUrls}
                    maxFiles={1}
                    label="Attach photo"
                    onChange={setImageUrls}
                  />
                </div>
              )}

              <form
                onSubmit={handleSend}
                className="p-3 border-t border-stone-200 dark:border-zinc-800 flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => setShowUploader((v) => !v)}
                  aria-label="Attach image"
                  className="w-10 h-10 rounded-lg border border-stone-200 dark:border-zinc-700 flex items-center justify-center text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 shrink-0"
                >
                  <ImageIcon className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Write a message inside BazarPk..."
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-stone-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-700"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" /> Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Moderation Incidents & Appeal Mechanism */}
      {incidents.length > 0 && (
        <section className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100">
            Moderation notices &amp; appeals
          </h2>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            Automated detections can occasionally make mistakes. If a message was blocked unfairly, submit an appeal for human review.
          </p>
          <div className="divide-y divide-stone-200 dark:divide-zinc-800">
            {incidents.map((inc) => (
              <div key={inc.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-stone-900 dark:text-zinc-100">{inc.reason}</p>
                  <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                    Action: {inc.actionTaken} · Appeal: {inc.appealStatus} · {formatDateTime(inc.createdAt)}
                  </p>
                </div>
                {inc.appealStatus === 'none' && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={appealNote}
                      onChange={(e) => setAppealNote(e.target.value)}
                      placeholder="Explain why this was safe..."
                      className="px-3 py-1.5 text-xs rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAppeal(inc.id)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 whitespace-nowrap"
                    >
                      Appeal
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
          {appealMsg && <p className="text-xs text-emerald-800 dark:text-emerald-400">{appealMsg}</p>}
        </section>
      )}
    </div>
  );
}
