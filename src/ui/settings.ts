import type { Volumes } from '../audio/audio';
import { isMode, type GameMode } from '../sim/config';
export interface Settings { sens: number; invertY: boolean; shake: boolean; contrast: boolean; captions: boolean; slot: number; quality: 'auto' | 'high' | 'low'; vol: Volumes; name: string; mode: GameMode }
const KEY = 'golden-banana.settings.v1';
const base: Settings = { sens: 1, invertY: false, shake: true, contrast: false, captions: true, slot: 0, name: '', quality: 'auto', mode: 'trio', vol: { Master: 0.8, Music: 0.55, Ambience: 0.6, SFX: 0.9, Voice: 0.8, UI: 0.7, mute: false } };
export function loadSettings(): Settings { try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { ...base, ...s, mode: isMode(s.mode) ? s.mode : base.mode, vol: { ...base.vol, ...s.vol } }; } catch { return structuredClone(base); } }
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장이 막혀도 게임은 계속된다 */ } }
/** 플레이 기록(§11). 최근 50판만 남긴다 */
export function saveRound(r: object) { try { const k = 'golden-banana.rounds.v1', a = JSON.parse(localStorage.getItem(k) ?? '[]'); a.push(r); localStorage.setItem(k, JSON.stringify(a.slice(-50))); } catch { /* 무시 */ } }
