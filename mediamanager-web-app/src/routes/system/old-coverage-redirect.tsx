import { Navigate, useParams } from "react-router";
import { COVERAGE_PATH } from "./system-paths";

/** "/coverage" and "/coverage/2026" moved below System; old bookmarks still open them. */
export function OldCoverageRedirect() {
    const { year } = useParams<{ year: string }>();
    let target = COVERAGE_PATH;
    if (year) {
        target = `${COVERAGE_PATH}/${year}`;
    }
    return <Navigate to={target} replace />;
}
