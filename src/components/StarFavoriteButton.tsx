import React, { useState } from 'react';
import { supabase } from '../lib/supabase';

interface StarFavoriteButtonProps {
  sessionId: string;
}

export function StarFavoriteButton({ sessionId }: StarFavoriteButtonProps) {
  const [isFav, setIsFav] = useState(false);

  async function toggle() {
    const next = !isFav;
    setIsFav(next);
    try {
      await supabase
        .from('backtest_sessions')
        .update({ is_favorite: next })
        .eq('id', sessionId);
    } catch (err) {
      console.error('Failed to update favorite:', err);
      setIsFav(!next); // Revert on error
    }
  }

  return (
    <button
      onClick={toggle}
      title={isFav ? 'Remove from favorites' : 'Save as favorite'}
      style={{
        position: 'absolute',
        bottom: 8,
        left: 8,
        zIndex: 10,
        width: 28,
        height: 28,
        borderRadius: 6,
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        color: isFav ? '#f59e0b' : '#4b5563',
        fontSize: 18,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'color 0.15s',
      }}
    >
      {isFav ? '★' : '☆'}
    </button>
  );
}
