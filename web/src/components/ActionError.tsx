interface Props {
  error: string | null;
  conflict?: boolean;
  onRefresh?: () => void;
}

export default function ActionError({ error, conflict, onRefresh }: Props) {
  if (!error) return null;
  return (
    <div className="alert" role="alert">
      <p>{error}</p>
      {conflict && onRefresh && (
        <button type="button" className="secondary" onClick={onRefresh}>
          Обновить данные
        </button>
      )}
    </div>
  );
}
