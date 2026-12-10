import { NotebookPen, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { useCreateNote, useDeleteNote, useNotes } from '@/features/notes/api';
import { ApiError } from '@/lib/api-client';
import { errorMessage } from '@/lib/errors';
import { formatDateTime, formatRelative, pluralise } from '@/lib/format';
import { toast } from '@/store/toast-store';

const MAX_NOTE_LENGTH = 5000;

// The fields the API reports validation errors against. Anything else it sends
// back falls through to the form-level message.
const NOTE_FIELDS = ['content', 'author', 'recorded_at'] as const;

type NoteErrors = Partial<Record<(typeof NOTE_FIELDS)[number] | 'form', string>>;

/**
 * Turns a failed create into per-input messages. The API says which field it
 * rejected, and dropping every message in the same place throws that away.
 */
function toFieldErrors(error: unknown): NoteErrors {
  if (error instanceof ApiError && error.isValidation) {
    const mapped: NoteErrors = {};
    for (const [field, message] of Object.entries(error.fieldErrors)) {
      const name = field.split('.')[0] as (typeof NOTE_FIELDS)[number];
      if (NOTE_FIELDS.includes(name)) mapped[name] = message;
    }
    if (Object.keys(mapped).length > 0) return mapped;
  }
  return { form: errorMessage(error) };
}

export function NotesSection({ patientId }: { patientId: string }) {
  const notesQuery = useNotes(patientId);
  const createNote = useCreateNote(patientId);
  const deleteNote = useDeleteNote(patientId);

  const [content, setContent] = useState('');
  const [author, setAuthor] = useState('');
  const [recordedAt, setRecordedAt] = useState('');
  const [errors, setErrors] = useState<NoteErrors>({});
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = content.trim();

    // Collect messages per field so a bad date lands under the date input. Pile them
    // all onto the note text and the user is left guessing which one is wrong.
    const found: NoteErrors = {};
    if (!trimmed) {
      found.content = 'A note cannot be empty.';
    } else if (trimmed.length > MAX_NOTE_LENGTH) {
      found.content = `A note must be ${MAX_NOTE_LENGTH} characters or fewer.`;
    }
    if (recordedAt && new Date(recordedAt).getTime() > Date.now()) {
      found.recorded_at = 'A note cannot be recorded in the future.';
    }
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    setErrors({});
    try {
      await createNote.mutateAsync({
        content: trimmed,
        author: author.trim() || null,
        recorded_at: recordedAt ? new Date(recordedAt).toISOString() : null,
      });
      setContent('');
      setRecordedAt('');
      toast.success('Note added', 'The summary has been refreshed.');
    } catch (error) {
      setErrors(toFieldErrors(error));
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteNote.mutateAsync(pendingDelete);
      toast.success('Note deleted');
    } catch (error) {
      toast.error('Could not delete the note', errorMessage(error));
    } finally {
      setPendingDelete(null);
    }
  };

  const notes = notesQuery.data ?? [];

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Clinical notes</CardTitle>
          <p className="text-ink-muted mt-0.5 text-xs">
            {notesQuery.isSuccess ? pluralise(notes.length, 'note') : 'Loading notes…'}
          </p>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-5 pt-2">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
          <Field label="New note" error={errors.content} required>
            <Textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="Document the consultation, findings and plan…"
              maxLength={MAX_NOTE_LENGTH}
              aria-invalid={Boolean(errors.content)}
              required
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Author" error={errors.author}>
              <Input
                value={author}
                onChange={(event) => setAuthor(event.target.value)}
                placeholder="Dr. A. Whitfield"
                aria-invalid={Boolean(errors.author)}
              />
            </Field>
            <Field label="Recorded at" error={errors.recorded_at} hint="Defaults to now.">
              <Input
                type="datetime-local"
                value={recordedAt}
                onChange={(event) => setRecordedAt(event.target.value)}
                aria-invalid={Boolean(errors.recorded_at)}
              />
            </Field>
            <Button type="submit" loading={createNote.isPending} className="sm:mb-0.5">
              Add note
            </Button>
          </div>
          {errors.form && (
            <p role="alert" className="text-status-critical text-xs">
              {errors.form}
            </p>
          )}
        </form>

        <div className="border-border-subtle border-t pt-4">
          {notesQuery.isPending ? (
            <div className="space-y-3" aria-busy="true">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ))}
            </div>
          ) : notesQuery.isError ? (
            <ErrorState error={notesQuery.error} onRetry={() => void notesQuery.refetch()} />
          ) : notes.length === 0 ? (
            <EmptyState
              icon={NotebookPen}
              title="No notes yet"
              description="The first note will also seed the generated summary."
            />
          ) : (
            <ol className="flex flex-col gap-3">
              {notes.map((note) => (
                <li
                  key={note.id}
                  className="border-border-subtle bg-surface-muted/50 rounded-lg border p-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-ink-muted text-xs">
                      <time dateTime={note.recorded_at} className="text-ink font-medium">
                        {formatDateTime(note.recorded_at)}
                      </time>
                      <span aria-hidden> · </span>
                      <span>{formatRelative(note.recorded_at)}</span>
                      {note.author && (
                        <>
                          <span aria-hidden> · </span>
                          <span>{note.author}</span>
                        </>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setPendingDelete(note.id)}
                      aria-label={`Delete note recorded on ${formatDateTime(note.recorded_at)}`}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                      Delete
                    </Button>
                  </div>
                  <p className="text-ink mt-2 text-sm whitespace-pre-wrap">{note.content}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </CardContent>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete this note?"
        description="The note will be removed from the chart and from the generated summary. This cannot be undone."
        loading={deleteNote.isPending}
        onConfirm={() => void handleDelete()}
      />
    </Card>
  );
}
