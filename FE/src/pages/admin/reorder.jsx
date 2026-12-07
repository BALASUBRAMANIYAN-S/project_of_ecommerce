/* eslint-disable react-refresh/only-export-components */
// moves item i up (-1) or down (+1) and returns the new list
const move = (list, i, d) => {
  const next = [...list];
  [next[i], next[i + d]] = [next[i + d], next[i]];
  return next;
};

const ArrowButtons = ({ index, count, onMove, disabled, name }) => (
  <div className="flex flex-col">
    <button type="button" className="rounded px-1.5 leading-none text-gray-500 hover:bg-gray-100 hover:text-ink disabled:opacity-30" disabled={disabled || index === 0} onClick={() => onMove(index, -1)} aria-label={`Move ${name} up`}>
      ▲
    </button>
    <button type="button" className="rounded px-1.5 leading-none text-gray-500 hover:bg-gray-100 hover:text-ink disabled:opacity-30" disabled={disabled || index === count - 1} onClick={() => onMove(index, 1)} aria-label={`Move ${name} down`}>
      ▼
    </button>
  </div>
);

export { move, ArrowButtons };
