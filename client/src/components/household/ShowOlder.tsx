import { Button } from '../ui/Button';

export function ShowOlder({ older, onClick }: { older: number; onClick: () => void }) {
  if (older <= 0) return null;
  return (
    <div className="flex justify-center pt-2">
      <Button size="sm" variant="ghost" onClick={onClick}>
        Show older ({older})
      </Button>
    </div>
  );
}
