import { useState } from 'react';
import { Switch } from '../../components/ui/Switch';
import { GalleryCard, Specimen } from './Specimen';

/** The shared Switch as the app has it, off, on and disabled */
export function SwitchCard() {
  const [off, setOff] = useState(false);
  const [on, setOn] = useState(true);
  return (
    <GalleryCard title="Switch">
      <Specimen control="Switch" state="Off">
        <Switch checked={off} onCheckedChange={setOff} aria-label="Sample setting" />
      </Specimen>
      <Specimen control="Switch" state="On">
        <Switch checked={on} onCheckedChange={setOn} aria-label="Sample setting" />
      </Specimen>
      <Specimen control="Switch" state="Disabled">
        <Switch checked={false} onCheckedChange={() => {}} disabled aria-label="Sample setting" />
      </Specimen>
    </GalleryCard>
  );
}
