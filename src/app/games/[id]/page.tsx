'use client';

import { useParams } from 'next/navigation';
import { GameScreen } from '@/components/game/GameScreen';

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  return <GameScreen gameId={id} />;
}
