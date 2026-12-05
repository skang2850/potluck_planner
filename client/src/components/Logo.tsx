import { Link } from "react-router";

// The icon is public/favicon.svg, the same file the browser tab shows.
export function Logo() {
  return (
    <Link to="/" className="logo">
      <img
        src={`${import.meta.env.BASE_URL}favicon.svg`}
        alt=""
        width="32"
        height="32"
      />
      Potluck
    </Link>
  );
}
