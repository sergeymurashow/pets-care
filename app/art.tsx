export function Pet({ speciesId }: { speciesId: string }) {
  if (speciesId !== "dog" && speciesId !== "cat") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 120 112"
        fill="#fff9ec"
        stroke="#302942"
        strokeWidth="3.4"
      >
        <ellipse cx="28" cy="46" rx="11" ry="15" transform="rotate(-24 28 46)" />
        <ellipse cx="48" cy="30" rx="10" ry="15" transform="rotate(-12 48 30)" />
        <ellipse cx="72" cy="30" rx="10" ry="15" transform="rotate(12 72 30)" />
        <ellipse cx="92" cy="46" rx="11" ry="15" transform="rotate(24 92 46)" />
        <path d="M37 65Q60 42 83 65Q103 87 85 97Q78 101 60 95Q42 101 35 97Q17 87 37 65Z" />
      </svg>
    );
  }
  const dog = speciesId === "dog";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 112"
      fill="none"
      stroke="#302942"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        fill={dog ? "#ffc875" : "#fff9ec"}
        d={
          dog
            ? "M23 64Q19 21 60 19Q99 16 99 65Q103 100 61 101Q17 101 23 64Z"
            : "M15 65L17 11Q19 5 46 27Q60 23 74 27L101 9Q105 9 105 65Q111 100 60 101Q10 100 15 65Z"
        }
      />
      {dog ? (
        <path
          fill="#bc7148"
          d="M38 23Q14 16 5 62Q8 81 25 67ZM82 23Q106 16 115 62Q112 81 95 67Z"
        />
      ) : (
        <path
          stroke="#f3a673"
          strokeWidth="6"
          d="M48 32l2 8m10-9v11m12-10-2 8"
        />
      )}
      <path strokeWidth="6" d="M40 58v4m40-4v4" />
      <path stroke="#ff9c91" strokeWidth="6" d="M28 71h6m52 0h6" />
      <path fill="#302942" d="M54 69Q60 67 66 69L60 75Z" />
      <path d="M60 75q-6 10-13 3m13-3q6 10 13 3" />
      {!dog && <path d="M21 76L4 73m18 9L6 86m93-10 17-3m-18 9 16 4" />}
    </svg>
  );
}
