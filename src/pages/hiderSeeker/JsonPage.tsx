import { useState, useEffect } from 'react';
import { useHsMatch } from '../../hiderSeeker/HsMatchContext';
import { matchJson } from '../../hiderSeeker/matchJson';
import { MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

export function JsonPage() {
  const { mode, view, publicView } = useHsMatch();
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  // Determine the appropriate view based on user role
  const selectedView = mode === 'PLAY' ? HIDER_VIEW : PUBLIC_VIEW;

  const handleCopy = async () => {
    const jsonText = matchJson(MATCH, selectedView);
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(jsonText);
        setCopyStatus('Copied.');
      } else {
        setCopyStatus('Copy failed: select the text and copy it by hand.');
      }
    } catch (error) {
      setCopyStatus('Copy failed: select the text and copy it by hand.');
    }
  };

  return (
    <>
      <button onClick={handleCopy} aria-label="Copy">Copy</button>
      <pre>{matchJson(MATCH, selectedView)}</pre>
      {copyStatus && <p>{copyStatus}</p>}
    </>
  );
}