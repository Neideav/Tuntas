'use client';

import React, { useState } from 'react';
import { Send, Trash2, CornerDownRight } from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { APP_LOCALE } from '@/lib/locale';
import { showToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';

export interface CommentItem {
  id: number;
  note_id: number;
  user_id: number;
  parent_id: number | null;
  content: string;
  created_at: string;
  user?: { id: number; name: string; email: string };
  replies?: CommentItem[];
}

interface NoteCommentsModalProps {
  isOpen: boolean;
  noteId: number;
  noteTitle: string;
  comments: CommentItem[];
  onClose: () => void;
  onCommentAdded: () => void;
}

export function NoteCommentsModal({
  isOpen,
  noteId,
  noteTitle,
  comments,
  onClose,
  onCommentAdded,
}: NoteCommentsModalProps) {
  const [newComment, setNewComment] = useState('');
  const [replyParentId, setReplyParentId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      setSubmitting(true);
      const res = await api.post(`/notes/${noteId}/comments`, {
        content: newComment.trim(),
        parent_id: replyParentId,
      });

      if (res.data?.success) {
        showToast('Comment added successfully.', 'success');
        setNewComment('');
        setReplyParentId(null);
        onCommentAdded();
      }
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to add comment.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (!confirm('Delete this comment?')) return;
    try {
      await api.delete(`/notes/${noteId}/comments/${commentId}`);
      showToast('Comment deleted.', 'info');
      onCommentAdded();
    } catch (err: unknown) {
      showToast(extractApiErrorMessage(err, 'Failed to delete comment.'), 'error');
    }
  };

  const renderCommentThread = (item: CommentItem, isReply = false) => {
    const isDeletedTombstone =
      item.content === '[Komentar ini telah dihapus oleh penulis atau moderator]' ||
      item.content === '[This comment has been deleted by the author or moderator]';

    return (
      <div
        key={item.id}
        className={`p-3.5 rounded-2xl bg-card border border-neutral-200 dark:border-neutral-800/80 space-y-2 transition ${
          isReply ? 'ml-6 bg-surface border-neutral-200 dark:border-neutral-800' : ''
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`h-7 w-7 rounded-full font-bold text-[11px] flex items-center justify-center ${
              isDeletedTombstone ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-500' : 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
            }`}>
              {item.user?.name ? item.user.name.substring(0, 2).toUpperCase() : 'U'}
            </div>
            <div>
              <h5 className={`font-bold text-xs ${isDeletedTombstone ? 'text-neutral-400 dark:text-neutral-500' : 'text-foreground'}`}>
                {item.user?.name || 'User'}
              </h5>
              <p className="text-[10px] text-neutral-400 dark:text-neutral-500">
                {new Date(item.created_at).toLocaleString(APP_LOCALE)}
              </p>
            </div>
          </div>

          {!isDeletedTombstone && (
            <div className="flex items-center gap-1">
              {!isReply && (
                <button
                  type="button"
                  onClick={() => setReplyParentId(item.id)}
                  className="text-[11px] font-semibold text-neutral-900 dark:text-white hover:underline px-2 py-0.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                >
                  Reply
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDeleteComment(item.id)}
                className="p-1 rounded-md text-neutral-400 dark:text-neutral-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                title="Delete Comment"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        <p className={`text-xs leading-relaxed font-sans pl-1 whitespace-pre-wrap ${
          isDeletedTombstone ? 'text-neutral-400 dark:text-neutral-500 italic' : 'text-neutral-800 dark:text-neutral-200'
        }`}>
          {item.content}
        </p>

        {item.replies && item.replies.length > 0 && (
          <div className="pt-2 space-y-2 border-t border-neutral-200 dark:border-neutral-800">
            {item.replies.map((reply) => renderCommentThread(reply, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Discussion: ${noteTitle || 'Note'}`}
      description={`${comments.length} comment ${comments.length === 1 ? 'thread' : 'threads'} on this note`}
      maxWidth="lg"
      footer={
        <div className="w-full space-y-2">
          {replyParentId && (
            <div className="px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-between text-xs text-foreground">
              <span className="flex items-center gap-1 font-semibold">
                <CornerDownRight className="h-3.5 w-3.5 text-foreground" />
                <span>Replying to comment...</span>
              </span>
              <button
                type="button"
                onClick={() => setReplyParentId(null)}
                className="text-neutral-900 dark:text-white hover:underline text-[11px] font-bold cursor-pointer"
              >
                Cancel Reply
              </button>
            </div>
          )}
          <form onSubmit={handleSubmitComment} className="flex items-center gap-2">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder={replyParentId ? 'Write a reply...' : 'Write a comment or @mention a member...'}
              className="flex-1 h-11 px-3.5 rounded-xl border border-border bg-card text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring focus:border-foreground"
            />
            <button
              type="submit"
              disabled={submitting || !newComment.trim()}
              className="h-11 px-4 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  <span>Send</span>
                </>
              )}
            </button>
          </form>
        </div>
      }
    >
      <div className="space-y-3">
        {comments.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-400 dark:text-neutral-500 italic">
            No comments on this note yet. Start the discussion below!
          </div>
        ) : (
          comments.map((c) => renderCommentThread(c, false))
        )}
      </div>
    </Modal>
  );
}
