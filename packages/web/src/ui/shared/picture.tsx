import { useRef, useState } from "preact/hooks";

/** A picture somebody showed, as wide as the words around it. A click makes it as large as the window. */
export function Picture({ address, name }: { address: string; name: string }) {
  const [isMissing, setMissing] = useState(false);
  const large = useRef<HTMLDialogElement>(null);
  const close = () => large.current?.close();
  if (isMissing) return <span class="picture-name">{name} (can't be shown any more)</span>;
  return (
    <>
      <button type="button" class="picture" title="Make it larger" onClick={() => large.current?.showModal()}>
        <img src={address} alt={name} onError={() => setMissing(true)} />
      </button>
      {/* Escape closes only this, not the conversation behind it. */}
      <dialog ref={large} class="picture-large" aria-label={name} onClick={close} onKeyDown={(event) => event.stopPropagation()}>
        <img src={address} alt={name} />
        <footer>
          <span>{name}</span>
          <a href={address} target="_blank" rel="noreferrer">
            Open in a tab
          </a>
          <button type="button" onClick={close}>
            Close
          </button>
        </footer>
      </dialog>
    </>
  );
}
