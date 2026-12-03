import { useEffect, useState } from "react";

type Async<T> = { data: T | null; error: string | null };
type Settled<T> = Async<T> & { key: string };

export function useAsync<T>(job: () => Promise<T>, deps: readonly (string | number | undefined)[]): Async<T> {
    const key = deps.map(String).join("\u0000");
    const [settled, setSettled] = useState<Settled<T> | null>(null);

    useEffect(() => {
        let cancelled = false;
        job().then(
            (data) => {
                if (!cancelled) setSettled({ key, data, error: null });
            },
            (e: unknown) => {
                if (!cancelled) setSettled({ key, data: null, error: e instanceof Error ? e.message : String(e) });
            },
        );
        return () => {
            cancelled = true;
        };
    }, [key]);

    return settled?.key === key ? settled : { data: null, error: null };
}
