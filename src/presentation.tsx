import { useState, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useInterfaceTheme, Player, fromGraph, projectScene } from '@foldot/react';
import '@foldot/react/player.css';
import './presentation.css';

const { graph, initial, flowOnly, layerKeys } = JSON.parse(document.getElementById('slides')!.textContent!);
const data = fromGraph(graph);
const scene = projectScene(data.shapes);

function Presentation() {
  const theme = useInterfaceTheme();
  useLayoutEffect(() => {
    container.dataset.foldotTheme = theme;
  }, [theme]);
  const [playing, play] = useState(true);
  if (playing)
    return (
      <Player
        scene={scene}
        variables={data.variables}
        initial={initial}
        flowOnly={flowOnly}
        layerKeys={layerKeys}
        onClose={() => play(false)}
      />
    );
  return (
    <section>
      <img src={document.querySelector<HTMLLinkElement>('link[rel="icon"]')!.href} width={44} alt="" />
      <h1>Foldot presentation</h1>
      <p>Playback only. Ask the author for an editable HTML file to make changes.</p>
      <button autoFocus onClick={() => play(true)}>
        Play again
      </button>
    </section>
  );
}

const container = document.querySelector('main')!;
createRoot(container).render(<Presentation />);
