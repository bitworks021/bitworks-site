import { Card } from "@/components/ui";

/** Setup steps for labs that run on the student's own computer (Class 5). */
export function DownloadSteps() {
  return (
    <Card className="p-5 text-sm">
      <p className="font-semibold">Set up the lab (one time, ~10 minutes)</p>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-ink-2">
        <li>Install <a className="font-semibold text-brand underline" href="https://www.python.org/downloads/" target="_blank" rel="noreferrer">Python 3.9 or newer</a>. On Windows, tick <strong>“Add Python to PATH”</strong>.</li>
        <li>Unzip the downloaded file to a folder such as <em>Documents</em>.</li>
        <li>Windows: double-click <code className="rounded bg-sunk px-1">start_windows.bat</code>. Mac/Linux: run <code className="rounded bg-sunk px-1">./start_mac_linux.sh</code>.</li>
        <li>The lab opens in your browser at <code className="rounded bg-sunk px-1">127.0.0.1:5000</code>. Needs internet only the first time.</li>
      </ol>
      <p className="mt-3 text-xs text-ink-3">Class 5 progress and face photos stay on the computer where the lab is installed.</p>
    </Card>
  );
}
