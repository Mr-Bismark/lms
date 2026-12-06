import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

// Subscribes to every change (insert/update/delete) on a table and calls
// `onChange` — callers just re-run their existing load function, so there's
// one source of truth for "how do I fetch this data" whether it's the
// initial load or a live update. Each table gets its own channel per
// mounted component; unsubscribes automatically on unmount so switching
// pages doesn't leak connections.
export function useRealtimeTable(table: string, onChange: () => void, enabled = true) {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    if (!enabled) return
    const channel = supabase
      .channel(`realtime:${table}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, () => onChangeRef.current())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, enabled])
}
