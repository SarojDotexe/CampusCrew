import React, { useRef } from 'react';
import { FileText, Image as ImageIcon, Paperclip, Trash2, Upload } from 'lucide-react';
import { Button } from '../common';

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Mobile-friendly FileUpload component with file previews and 44px remove buttons.
 */
export default function FileUpload({
  label = 'Reference File Attachments',
  helperText = 'Attach notes, question sheets, lab manuals, or sketches (PDF, images, docs).',
  files = [],
  onChange,
  accept = '.pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.zip',
  multiple = true,
}) {
  const inputRef = useRef(null);

  const handleFileSelect = (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    const mapped = selected.map((file) => ({
      id: `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      rawFile: file,
      fileName: file.name,
      fileSize: formatBytes(file.size),
      mimeType: file.type,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
    }));

    onChange(multiple ? [...files, ...mapped] : mapped.slice(0, 1));
    e.target.value = '';
  };

  const handleRemove = (id) => {
    onChange(files.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-2.5">
      {label && (
        <label className="block text-sm font-medium text-navy-800 dark:text-slate-200">{label}</label>
      )}

      <div className="rounded-xl border border-dashed border-navy-300 bg-navy-50/70 p-4 text-center dark:border-night-border dark:bg-night-surface/70 sm:p-5">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFileSelect}
          className="sr-only"
          aria-label={label}
        />

        <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-white text-brand-600 shadow-sm dark:bg-night-card dark:text-brand-400">
          <Upload className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-navy-800 dark:text-night-text">
          Select reference files from your device
        </p>
        {helperText && <p className="mt-1 text-xs text-navy-500 dark:text-night-muted">{helperText}</p>}

        <div className="mt-3.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
            leftIcon={<Paperclip className="h-4 w-4" />}
          >
            Choose Files
          </Button>
        </div>
      </div>

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((file) => {
            const isImage = Boolean(file.previewUrl);
            return (
              <li
                key={file.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 dark:border-night-border dark:bg-night-card"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {isImage ? (
                    <img
                      src={file.previewUrl}
                      alt={file.fileName}
                      className="h-10 w-10 shrink-0 rounded-lg border border-navy-200 object-cover dark:border-night-border"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                      {file.mimeType?.startsWith('image/') ? (
                        <ImageIcon className="h-5 w-5" />
                      ) : (
                        <FileText className="h-5 w-5" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-navy-900 dark:text-night-text">
                      {file.fileName}
                    </p>
                    <p className="text-xs text-navy-500 dark:text-night-muted">{file.fileSize}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemove(file.id)}
                  aria-label={`Remove ${file.fileName}`}
                  className="touch-target inline-flex shrink-0 items-center justify-center rounded-lg text-navy-400 hover:bg-rose-50 hover:text-rose-600 dark:text-night-muted dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
