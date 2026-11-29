import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import { createAccount, saveImportSettings } from '../../../api/accounts';
import { importConfirm, importPreview, type ImportRow } from '../../../api/transactions';
import { useAccounts } from '../../../hooks/useAccounts';
import { useCanSave } from '../../../hooks/useConnection';
import {
  buildImportRows,
  columnKeys,
  decodeCsvBytes,
  detectCsvPreset,
  parseCsvRecords,
  type ColumnRole,
} from '../../../utils/csv';
import { Button } from '../../ui/Button';
import { ImportModal } from '../../transactions/ImportModal';
import { refreshSimple } from './SimpleExpenseSheet';

// Household only mode's upload: a CSV from ING (phone or computer file picker) goes straight in
// with no mapping screen. The first upload makes the "ING" record of their bank, silently. Exact
// repeats are left out by the importer's own ids; lookalikes are left out too, with a one-line
// offer to add them. A file the preset doesn't know opens the usual import screens.

export interface UploadResult {
  imported: number;
  /** Imported money-out rows that belong in the sorting pile */
  outflows: number;
  /** Rows that looked like ones already there, left out (the person can add them) */
  possibleDuplicates: ImportRow[];
  accountId: string;
}

const ING_NAME = 'ING';

export function SimpleUpload({ onDone }: { onDone: (result: UploadResult) => void }) {
  const qc = useQueryClient();
  const canSave = useCanSave();
  const { data: accounts = [] } = useAccounts();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fallback, setFallback] = useState<{ file: File; accountId: string } | null>(null);

  async function ingAccount(): Promise<string> {
    const found = accounts.find(
      (a) => !a.closedAt && a.name.trim().toLowerCase() === ING_NAME.toLowerCase(),
    );
    if (found) return found.id;
    const made = await createAccount({
      name: ING_NAME,
      type: 'checking',
      startingBalance: 0,
      currency: 'AUD',
    });
    await qc.invalidateQueries({ queryKey: ['accounts'] });
    return made.id;
  }

  async function upload(file: File) {
    setError('');
    setBusy(true);
    try {
      const accountId = await ingAccount();
      const content = decodeCsvBytes(await file.arrayBuffer(), 'auto');
      const records = parseCsvRecords(content, ',');
      const preset = detectCsvPreset(records[0] ?? []);
      if (!preset) {
        // Not a file this screen knows: the usual import screens, with the file already chosen
        setFallback({ file, accountId });
        return;
      }
      const built = buildImportRows(records.slice(preset.skipRows + 1), preset.roles, {
        dateFormat: preset.dateFormat,
        numberFormat: preset.numberFormat,
        minor: 2,
      });
      if (typeof built === 'string' || !built.rows.length)
        throw new Error('This file has no payments in it');
      const preview = await importPreview(accountId, built.rows);
      const clean = built.rows.filter(
        (_, i) => !preview[i]?.isDuplicate && !preview[i]?.possibleDuplicate,
      );
      const lookalikes = built.rows.filter(
        (_, i) => !preview[i]?.isDuplicate && !!preview[i]?.possibleDuplicate,
      );
      if (clean.length) await importConfirm(accountId, clean, file.name);
      // Remembered like any import, so the full app reads this bank's files the same way
      const columns: Record<string, ColumnRole> = {};
      columnKeys(records[0]).forEach((key, i) => (columns[key] = preset.roles[i]));
      let layoutError = '';
      try {
        await saveImportSettings(accountId, {
          delimiter: preset.delimiter,
          encoding: 'auto',
          skipRows: preset.skipRows,
          columns,
          dateFormat: preset.dateFormat,
          numberFormat: preset.numberFormat,
          outWord: null,
        });
      } catch {
        layoutError =
          'Your payments are in, but this file’s layout wasn’t remembered. The next upload still works.';
      }
      await refreshSimple(qc);
      if (layoutError) setError(layoutError);
      onDone({
        imported: clean.length,
        outflows: clean.filter((r) => r.amount < 0).length,
        possibleDuplicates: lookalikes,
        accountId,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read this file');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        aria-label="Bank file to upload"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void upload(file);
        }}
      />
      <Button
        variant="secondary"
        className="flex-1"
        disabled={!canSave || busy}
        onClick={() => input.current?.click()}
      >
        <Upload size={16} aria-hidden /> {busy ? 'Uploading…' : 'Upload'}
      </Button>
      {error && (
        <p
          role="alert"
          className="absolute bottom-full left-0 right-0 mb-1 rounded border border-border-light bg-page px-2 py-1 text-xs text-negative text-center shadow-xs"
        >
          {error}
        </p>
      )}
      {fallback && (
        <ImportModal
          isOpen
          initialFile={fallback.file}
          accountId={fallback.accountId}
          onClose={() => setFallback(null)}
          onImported={() => {
            void refreshSimple(qc);
            onDone({
              imported: 0,
              outflows: 0,
              possibleDuplicates: [],
              accountId: fallback.accountId,
            });
          }}
        />
      )}
    </>
  );
}
