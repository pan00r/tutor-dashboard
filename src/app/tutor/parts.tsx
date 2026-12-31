import type { Access } from "../../shared/schemas";
import { api, useAction } from "../ui/api";
import { Modal } from "../ui/kit";
import { CopyButton } from "./SignIn";

export function PaidSwitch({ lessonId, paid, reload }: { lessonId: string; paid: boolean; reload: () => Promise<void> }) {
  const { busy, run } = useAction();
  return (
    <button
      type="button" role="switch" aria-checked={paid} disabled={busy}
      className="switch"
      onClick={() => void run(async () => { await api("PATCH", `/tutor/lessons/${lessonId}/paid`, { paid: !paid }); await reload(); })}
    >
      <i aria-hidden />Bezahlt
    </button>
  );
}

export function AccessDialog({ nickname, access, onClose }: { nickname: string; access: Access; onClose: () => void }) {
  return (
    <Modal title={`Zugang für ${nickname}`} onClose={onClose}>
      <p>Das wird nur jetzt angezeigt. Schick Link und PIN am besten getrennt.</p>
      {access.link && (
        <div className="mt-4">
          <p className="font-semibold">Persönlicher Link</p>
          <p data-testid="link" className="my-2 rounded bg-desk p-3 break-all">{access.link}</p>
          <CopyButton text={access.link} label="Link kopieren" />
        </div>
      )}
      {access.pin && (
        <div className="mt-4">
          <p className="font-semibold">PIN</p>
          <p data-testid="pin" className="my-2 rounded bg-desk p-3 text-2xl tracking-widest tabular-nums">{access.pin}</p>
          <CopyButton text={access.pin} label="PIN kopieren" />
        </div>
      )}
      <div className="mt-6 text-right"><button type="button" className="btn btn-main" onClick={onClose}>Fertig</button></div>
    </Modal>
  );
}
