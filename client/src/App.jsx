import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import {
  Sun, Moon, Shield, User, Play, Radio, Users, CheckCircle, ArrowLeft, KeyRound, Eye, Lock, Sparkles, BookOpen,
  RotateCcw, Timer, Pause, Dices, Ghost, Skull, Heart, Compass, AlertCircle, Vote, Flame, MoonStar, Sunrise, Award, Crown, History, Shuffle, LogOut, Trophy, Swords, Camera, X
} from 'lucide-react';
import DualWheelModal from './components/DualWheelModal';
import VoteHistoryModal from './components/VoteHistoryModal';
import WolfExplodeModal from './components/WolfExplodeModal';
import KnightDuelModal from './components/KnightDuelModal';
import DayVoteModal from './components/DayVoteModal';
import SheriffElectionModal from './components/SheriffElectionModal';
import NightWizardModal from './components/NightWizardModal';
import BoardConfigView from './components/BoardConfigView';
import RoleGuideModal from './components/RoleGuideModal';
import { QRCodeSVG } from 'qrcode.react';
import QrScannerModal from './components/QrScannerModal';
import GameOverModal from './components/GameOverModal';

const SOCKET_URL = import.meta.env.VITE_SERVER_URL || 
  (window.location.hostname === 'localhost' ? 'http://localhost:3001' : `http://${window.location.hostname}:3001`);

const socket = io(SOCKET_URL);

const PRESETS = {
  6: ['狼人', '狼人', '預言家', '女巫', '平民', '平民'],
  7: ['狼人', '狼人', '預言家', '女巫', '獵人', '平民', '平民'],
  8: ['狼人', '狼人', '狼王', '預言家', '女巫', '獵人', '平民', '平民'],
  9: ['狼人', '狼人', '狼人', '預言家', '女巫', '獵人', '平民', '平民', '平民'],
  10: ['狼人', '狼人', '狼人', '預言家', '女巫', '獵人', '騎士', '平民', '平民', '平民'],
  12: ['狼人', '狼人', '狼人', '狼王', '預言家', '女巫', '獵人', '守衛', '平民', '平民', '平民', '平民']
};

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [view, setView] = useState('home');

  // 連線狀態與憑證
  const [roomCode, setRoomCode] = useState('');
  const [hostToken, setHostToken] = useState('');
  const [playerToken, setPlayerToken] = useState('');
  const [nickname, setNickname] = useState('');
  const [playerPassword, setPlayerPassword] = useState('');
  const [roomData, setRoomData] = useState(null);
  const [mySeat, setMySeat] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [gamePhase, setGamePhase] = useState('day');

  // 法官開房設定
  const [hostSeats, setHostSeats] = useState(12);
  const [enablePassword, setEnablePassword] = useState(false);
  const [hostPassword, setHostPassword] = useState('');
  const [enableSheriff, setEnableSheriff] = useState(true);
  const [winRule, setWinRule] = useState('side_kill');
  const [enableSubstitute, setEnableSubstitute] = useState(false); // ⭐️ 預設關閉頂替功能
  const [isSimpleMode, setIsSimpleMode] = useState(true); // ⭐️ 預設開啟極簡主持模式
  const [isDualRole, setIsDualRole] = useState(false); // ⭐️ 雙身份扣命模式開關
  const [playerDualRoles, setPlayerDualRoles] = useState({}); // 儲存全場雙身分狀態

  // 對局身分與存活狀態
  const [roleInputs, setRoleInputs] = useState([]);
  const [draftRoles, setDraftRoles] = useState({});
  const [undrawnRoles, setUndrawnRoles] = useState([]);
  const [selectedSwapSeat, setSelectedSwapSeat] = useState(null);
  const [selectedUndrawnIndex, setSelectedUndrawnIndex] = useState(null);
  const [playerStatus, setPlayerStatus] = useState({});
  const [sheriffSeat, setSheriffSeat] = useState(null);
  const [sheriffElectionDone, setSheriffElectionDone] = useState(false);

  // 勝負判定與局終復盤
  const [gameResult, setGameResult] = useState(null);
  const [showGameOverModal, setShowGameOverModal] = useState(false);

  // 白天發言麥序隊列狀態
  const [enableSpeechQueue, setEnableSpeechQueue] = useState(false);
  const [speechQueue, setSpeechQueue] = useState([]);
  const [currentSpeaker, setCurrentSpeaker] = useState(null);

  // 彈窗開關狀態
  const [confirmToggleSeat, setConfirmToggleSeat] = useState(null);
  const [substituteSeat, setSubstituteSeat] = useState(null);
  const [substituteNameInput, setSubstituteNameInput] = useState('');
  const [showExplodeModal, setShowExplodeModal] = useState(false);
  const [showKnightDuelModal, setShowKnightDuelModal] = useState(false);
  const [forceExplodeOverride, setForceExplodeOverride] = useState(false);
  const [showVoteModal, setShowVoteModal] = useState(false);
  const [showTransferBadgeModal, setShowTransferBadgeModal] = useState(false);
  const [showVoteHistoryModal, setShowVoteHistoryModal] = useState(false);
  const [showDualWheel, setShowDualWheel] = useState(false);
  const [showNightWizard, setShowNightWizard] = useState(false);
  const [showSheriffElectionModal, setShowSheriffElectionModal] = useState(false);

  // 橫幅狀態
  const [explodedBanner, setExplodedBanner] = useState(null);
  const [dawnBanner, setDawnBanner] = useState(null);
  const [sheriffElectionBanner, setSheriffElectionBanner] = useState(false);

  // 投票與歷史狀態
  const [voteHistory, setVoteHistory] = useState([]);
  const [dayBallots, setDayBallots] = useState({});
  const [dayExtraVotes, setDayExtraVotes] = useState({});
  const [sheriffCandidates, setSheriffCandidates] = useState([]);
  const [withdrawnCandidates, setWithdrawnCandidates] = useState([]);
  const [sheriffBallots, setSheriffBallots] = useState({});
  const [sheriffExtraVotes, setSheriffExtraVotes] = useState({});
  const [pendingCasualties, setPendingCasualties] = useState([]);

  // 夜間狀態
  const [lastGuardedSeat, setLastGuardedSeat] = useState(null);
  const [guardTarget, setGuardTarget] = useState(null);
  const [wolfKillTarget, setWolfKillTarget] = useState(null);
  const [witchSaved, setWitchSaved] = useState(false);
  const [witchPoisonTarget, setWitchPoisonTarget] = useState(null);
  const [witchAntidoteUsed, setWitchAntidoteUsed] = useState(false);
  const [witchPoisonUsed, setWitchPoisonUsed] = useState(false);
  const [seerCheckTarget, setSeerCheckTarget] = useState(null);

  // 轉盤設定
  const [wheelNumberMode, setWheelNumberMode] = useState('all');
  const [customWheelSeats, setCustomWheelSeats] = useState(null);

  // 玩家專屬狀態
  const [myRole, setMyRole] = useState(null);
  // ⭐️ 雙身份序位與扣命專屬狀態
  const [dualRoleOrder, setDualRoleOrder] = useState([]); // [role1, role2]
  const [isDualOrderLocked, setIsDualOrderLocked] = useState(false);
  const [orderCountdown, setOrderCountdown] = useState(30);
  const [isRevealing, setIsRevealing] = useState(false);
  const [boardConfig, setBoardConfig] = useState([]);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showRoleGuideModal, setShowRoleGuideModal] = useState(false);
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [showHostQrModal, setShowHostQrModal] = useState(false);
  const [ghostAllRoles, setGhostAllRoles] = useState(null);

  // 預設秒數
  const [timerSeconds, setTimerSeconds] = useState(90);
  const [defaultDuration, setDefaultDuration] = useState(90);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const timerRef = useRef(null);

  // ⭐️ 雙身份手動鎖定函式
  const handleLockDualRoles = (finalRoles) => {
    setIsDualOrderLocked(true);
    socket.emit('player:lock_role_order', {
      roomCode,
      playerToken,
      orderedRoles: finalRoles
    });
    playSound(650, 'triangle', 0.15);
  };

  // ⭐️ 雙身份 30 秒超時自動強制鎖定
  useEffect(() => {
    if (view === 'player_game' && roomData?.isDualRole && !isDualOrderLocked && orderCountdown > 0) {
      const cdTimer = setInterval(() => {
        setOrderCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(cdTimer);
            handleLockDualRoles(dualRoleOrder);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(cdTimer);
    }
  }, [view, isDualOrderLocked, orderCountdown, dualRoleOrder, roomData]);

  // ⭐️ 法官端手動扣命函式
  const handleDeductLife = (seatNum) => {
    const p = playerDualRoles[seatNum];
    if (!p) return;
    if (window.confirm(`確定要扣除【 ${seatNum} 號 】一條命嗎？\n第一身分（${p.roles[0]}）將倒牌，第二身分（${p.roles[1]}）將正式甦醒！`)) {
      socket.emit('host:deduct_player_life', { roomCode, hostToken, seatNumber: seatNum });
    }
  };

  const playSound = (freq = 440, type = 'sine', duration = 0.12) => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createGain ? ctx.createOscillator() : null;
      if (!osc) return;
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {}
  };

  const triggerVibration = (pattern = [80, 60, 80]) => {
    try {
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(pattern);
      }
    } catch (e) {}
  };

  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); }, [theme]);

  // ⭐️ 檢測手機原生相機掃描帶入的 ?room= 與 ?pwd=
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room');
    const urlPwd = params.get('pwd');
    if (urlRoom) {
      setRoomCode(urlRoom);
      if (urlPwd) setPlayerPassword(urlPwd);
      setView('player_login');
    }
  }, []);

  // 玩家端每 5 秒發送 Ping 心跳
  useEffect(() => {
    if (!roomCode || !playerToken) return;
    const pingInterval = setInterval(() => {
      socket.emit('player:ping', { roomCode, playerToken });
    }, 5000);
    return () => clearInterval(pingInterval);
  }, [roomCode, playerToken]);

  useEffect(() => {
    const savedRole = localStorage.getItem('f2f_role_type');
    const savedRoom = localStorage.getItem('f2f_room_code');

    if (savedRoom && savedRole === 'host') {
      const savedHostToken = localStorage.getItem('f2f_host_token');
      if (savedHostToken) {
        socket.emit('host:reconnect', { roomCode: savedRoom, hostToken: savedHostToken });
      }
    } else if (savedRoom && savedRole === 'player') {
      const savedPlayerToken = localStorage.getItem('f2f_player_token');
      if (savedPlayerToken) {
        socket.emit('player:reconnect', { roomCode: savedRoom, playerToken: savedPlayerToken });
      }
    }
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (view === 'player_game' || view === 'host_game') {
        e.preventDefault();
        e.returnValue = '遊戲進行中，確定要離開對局嗎？';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [view]);

  useEffect(() => {
    if (isTimerActive && timerSeconds > 0) {
      timerRef.current = setInterval(() => {
        setTimerSeconds((prev) => {
          if (prev === 31) { playSound(320, 'sine', 0.15); setTimeout(() => playSound(320, 'sine', 0.15), 200); }
          if (prev <= 6 && prev > 1) { playSound(650, 'triangle', 0.08); }
          if (prev <= 1) { clearInterval(timerRef.current); setIsTimerActive(false); playSound(880, 'sawtooth', 0.45); return 0; }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isTimerActive, timerSeconds]);

  useEffect(() => {
    socket.on('room:created', (data) => {
      setRoomData(data);
      setRoomCode(data.roomCode);
      setHostToken(data.hostToken || '');
      localStorage.setItem('f2f_role_type', 'host');
      localStorage.setItem('f2f_room_code', data.roomCode);
      localStorage.setItem('f2f_host_token', data.hostToken || '');
      setView('host_lobby');
    });

    socket.on('room:joined', ({ roomCode: code, room, playerToken: pToken }) => {
      setRoomCode(code);
      setRoomData(room);
      setPlayerToken(pToken);
      localStorage.setItem('f2f_role_type', 'player');
      localStorage.setItem('f2f_room_code', code);
      localStorage.setItem('f2f_player_token', pToken);
      setView('player_lobby');
    });

    socket.on('host:reconnected', (data) => {
      setRoomData(data.room);
      setRoomCode(data.room.roomCode);
      setHostToken(data.hostToken);
      setDraftRoles(data.finalRoles || {});
      setUndrawnRoles(data.undrawnRoles || []);
      setBoardConfig(data.boardConfig || []);
      setPlayerStatus(data.playerStatus || {});
      setSheriffSeat(data.sheriffSeat);
      setSheriffElectionDone(data.sheriffElectionDone);
      setVoteHistory(data.voteHistory || []);
      setGamePhase(data.phase || 'day');
      setEnableSpeechQueue(Boolean(data.room?.enableSpeechQueue));
      setSpeechQueue(data.speechQueue || []);
      setCurrentSpeaker(data.currentSpeaker || null);
      setGameResult(data.gameResult || null);
      const isSub = Boolean(data.enableSubstitute || data.room?.enableSubstitute);
      setEnableSubstitute(isSub);
      // ⭐️ 重整後還原極簡模式狀態
      setIsSimpleMode(typeof data.isSimpleMode === 'boolean' ? data.isSimpleMode : true);
      if (data.gameResult) setShowGameOverModal(true);

      if (data.status === 'in-game') {
        setView('host_game');
      } else if (data.status === 'draft') {
        setView('host_draft');
      } else {
        setView('host_lobby');
      }
      playSound(650, 'triangle', 0.15);
    });

    socket.on('player:reconnected', (data) => {
      setRoomCode(data.roomCode);
      setRoomData(data.room);
      setMySeat(data.mySeat);
      setMyRole(data.myRole);
      setBoardConfig(data.boardConfig || []);
      setPlayerStatus(data.playerStatus || {});
      setSheriffSeat(data.sheriffSeat);
      setVoteHistory(data.voteHistory || []);
      setGamePhase(data.phase || 'day');
      setGhostAllRoles(data.ghostAllRoles);
      setEnableSpeechQueue(Boolean(data.room?.enableSpeechQueue));
      setSpeechQueue(data.speechQueue || []);
      setCurrentSpeaker(data.currentSpeaker || null);
      setGameResult(data.gameResult || null);
      if (data.gameResult) setShowGameOverModal(true);

      if (data.status === 'in-game') {
        setView('player_game');
      } else {
        setView('player_lobby');
      }
      playSound(650, 'triangle', 0.15);
    });

    socket.on('error:reconnect_failed', (msg) => {
      clearSession();
      setErrorMessage(msg);
      setView('home');
    });

    socket.on('room:sync', (updatedRoom) => {
      setRoomData(updatedRoom);
      if (updatedRoom.voteHistory) setVoteHistory(updatedRoom.voteHistory);
      if (typeof updatedRoom.enableSubstitute === 'boolean') {
        setEnableSubstitute(updatedRoom.enableSubstitute);
      }

      const pToken = localStorage.getItem('f2f_player_token');
      if (pToken && updatedRoom.players && updatedRoom.players[pToken]) {
        setMySeat(updatedRoom.players[pToken].seatNumber || null);
      }
    });

    socket.on('host:draft_ready', ({ draftRoles: roles, undrawnRoles: undrawn, boardConfig: config }) => {
      setDraftRoles(roles);
      setUndrawnRoles(undrawn || []);
      setBoardConfig(config);
      setSelectedSwapSeat(null);
      setSelectedUndrawnIndex(null);
      setView('host_draft');
    });

    socket.on('game:started', ({ boardConfig: config, playerStatus: status, sheriffSeat: sh, voteHistory: hist }) => {
      setBoardConfig(config); setPlayerStatus(status || {}); setSheriffSeat(sh || null); setSheriffElectionDone(false);
      setVoteHistory(hist || []); setGamePhase('day'); setGhostAllRoles(null); setExplodedBanner(null); setDawnBanner(null);
      setSheriffElectionBanner(false); setDayBallots({}); setDayExtraVotes({}); setGameResult(null); setShowGameOverModal(false);
      setEnableSpeechQueue(false); setSpeechQueue([]); setCurrentSpeaker(null);
      setView('player_game');
    });

    socket.on('player:your_role', ({ role, seatNumber }) => { setMyRole(role); setMySeat(seatNumber); });

    // ⭐️ 接收雙身份發牌
    socket.on('player:your_dual_roles', ({ seatNumber, roles }) => {
      setMySeat(seatNumber);
      setDualRoleOrder(roles);
      setIsDualOrderLocked(false);
      setOrderCountdown(30);
      playSound(580, 'sine', 0.2);
    });

    // ⭐️ 接收自己扣命通知
    socket.on('player:life_lost', ({ remainingLives, activeRole }) => {
      setMyRole(activeRole);
      triggerVibration([200, 100, 200]);
      playSound(220, 'sawtooth', 0.5);
      alert(`⚠️ 您的第一身分已倒牌！目前第二身分【 ${activeRole} 】已正式甦醒生效！`);
    });

    // ⭐️ 法官端同步全場雙身份狀態
    socket.on('host:dual_roles_updated', ({ playerDualRoles: duals, draftRoles: drafts }) => {
      setPlayerDualRoles(duals || {});
      setDraftRoles(drafts || {});
    });

    // ⭐️ 全域扣命事件
    socket.on('game:life_deducted', ({ seatNumber, remainingLives, playerDualRoles: duals, playerStatus: status }) => {
      setPlayerDualRoles(duals || {});
      setPlayerStatus(status || {});
      playSound(300, 'sawtooth', 0.2);
    });

    socket.on('host:game_active', ({ finalRoles, undrawnRoles: undrawn, playerStatus: status, sheriffSeat: sh, voteHistory: hist, enableSubstitute: sub, isSimpleMode: simple }) => {
      setDraftRoles(finalRoles); setUndrawnRoles(undrawn || []); setPlayerStatus(status || {}); setSheriffSeat(sh || null); setSheriffElectionDone(false);
      setVoteHistory(hist || []); setGamePhase('day'); setExplodedBanner(null); setDawnBanner(null); setSheriffElectionBanner(false);
      setDayBallots({}); setDayExtraVotes({}); setGameResult(null); setShowGameOverModal(false);
      setEnableSpeechQueue(false); setSpeechQueue([]); setCurrentSpeaker(null);
      setLastGuardedSeat(null);
      setGuardTarget(null);
      setWitchAntidoteUsed(false);
      setWitchPoisonUsed(false);
      if (typeof sub === 'boolean') {
        setEnableSubstitute(sub);
        setRoomData((prev) => prev ? { ...prev, enableSubstitute: sub } : prev);
      }
      if (typeof simple === 'boolean') {
        setIsSimpleMode(simple);
      }
      setView('host_game');
    });

    socket.on('room:player_status_updated', (status) => setPlayerStatus(status));

    socket.on('game:phase_changed', ({ phase }) => {
      setGamePhase(phase);
      if (phase === 'night') {
        setIsRevealing(false);
        setSheriffElectionBanner(false);
        playSound(260, 'sine', 0.4);
        triggerVibration([100, 80, 100]);
      } else {
        playSound(580, 'sine', 0.4);
        triggerVibration(80);
      }
    });

    socket.on('game:sheriff_election_began', () => { setSheriffElectionBanner(true); playSound(520, 'triangle', 0.3); });
    socket.on('game:sheriff_updated', ({ sheriffSeat: sh }) => { setSheriffSeat(sh); setSheriffElectionDone(true); playSound(520, 'triangle', 0.3); });
    socket.on('game:dawn_report', ({ casualties }) => {
      setSheriffElectionBanner(false);
      setDawnBanner(casualties.length === 0 ? '☀️ 天亮了！昨晚是【平安夜】，無人倒牌！' : `☀️ 天亮了！昨晚倒牌玩家為：【 ${casualties.join(' 號、 ')} 號 】！`);
      triggerVibration([120, 80, 120]);
      setTimeout(() => setDawnBanner(null), 8000);
    });

    socket.on('game:wolf_exploded', ({ explodedSeat, explodedRole, playerStatus: status }) => {
      setPlayerStatus(status); setIsTimerActive(false);
      setExplodedBanner(`⚡ 警報：${explodedSeat} 號玩家（${explodedRole}）發動自爆！發言即刻終止，請準備入夜！`);
      playSound(220, 'sawtooth', 0.6);
      triggerVibration([200, 100, 200, 100, 300]);
    });

    socket.on('game:knight_dueled', ({ knightSeat, targetSeat, deadSeat, deadRole, duelResult, playerStatus: status }) => {
      setPlayerStatus(status);
      setIsTimerActive(false);
      setShowKnightDuelModal(false);
      triggerVibration([150, 100, 150]);
      if (duelResult === 'wolf_died') {
        setExplodedBanner(`⚔️ 騎士決鬥成功！【${knightSeat} 號】決鬥【${targetSeat} 號】，${targetSeat} 號為狼人（${deadRole}）倒牌出局！請法官主持入夜！`);
        playSound(880, 'triangle', 0.5);
      } else {
        setExplodedBanner(`⚔️ 騎士決鬥失敗！【${knightSeat} 號】決鬥【${targetSeat} 號】，${targetSeat} 號為好人，${knightSeat} 號騎士以死謝罪自戕倒牌！白天發言繼續！`);
        playSound(220, 'sawtooth', 0.5);
      }
    });

    socket.on('player:ghost_mode_unlocked', ({ allRoles }) => setGhostAllRoles(allRoles));
    socket.on('player:ghost_mode_revoked', () => setGhostAllRoles(null));
    socket.on('room:vote_history_updated', (history) => { setVoteHistory(history || []); playSound(540, 'triangle', 0.15); });

    socket.on('game:speech_queue_toggled', ({ enableSpeechQueue: enabled, speechQueue: queue, currentSpeaker: speaker }) => {
      setEnableSpeechQueue(Boolean(enabled));
      if (queue && queue.length > 0) setSpeechQueue(queue);
      if (speaker) setCurrentSpeaker(speaker);
    });

    socket.on('game:speech_updated', ({ enableSpeechQueue: enabled, speechQueue: queue, currentSpeaker: speaker }) => {
      if (typeof enabled === 'boolean') setEnableSpeechQueue(enabled);
      setSpeechQueue(queue || []);
      setCurrentSpeaker(speaker);
      setTimerSeconds(defaultDuration);
      setIsTimerActive(true);
      playSound(650, 'sine', 0.1);
    });

    socket.on('game:ended', (resultData) => {
      setGameResult(resultData);
      if (resultData.allRoles) setDraftRoles(resultData.allRoles);
      setShowGameOverModal(true);
      playSound(resultData.winner === 'wolves' ? 300 : 880, 'triangle', 0.6);
    });

    socket.on('room:reset_to_lobby', (updatedRoom) => {
      setRoomData(updatedRoom); setMyRole(null); setIsRevealing(false); setDraftRoles({}); setUndrawnRoles([]); setBoardConfig([]); setPlayerStatus({});
      setSheriffSeat(null); setSheriffElectionDone(false); setVoteHistory([]); setGhostAllRoles(null); setIsTimerActive(false);
      setShowDualWheel(false); setShowVoteModal(false); setShowExplodeModal(false); setShowNightWizard(false); setShowSheriffElectionModal(false);
      setShowTransferBadgeModal(false); setShowVoteHistoryModal(false); setShowGameOverModal(false); setGameResult(null);
      setSheriffCandidates([]); setWithdrawnCandidates([]); setSheriffBallots({}); setSheriffExtraVotes({}); setDayBallots({}); setDayExtraVotes({}); setGamePhase('day');
      setExplodedBanner(null); setDawnBanner(null); setSheriffElectionBanner(false);
      setEnableSpeechQueue(false); setSpeechQueue([]); setCurrentSpeaker(null);
      setLastGuardedSeat(null);
      setGuardTarget(null);
      setWitchAntidoteUsed(false);
      setWitchPoisonUsed(false);
      setView((prevView) => (prevView.startsWith('host_') ? 'host_lobby' : 'player_lobby'));
    });

    socket.on('host:substitute_success', ({ seatNumber, newNickname }) => {
      setSubstituteSeat(null);
      setSubstituteNameInput('');
      alert(`已成功將【 ${seatNumber} 號 】更換為新玩家【 ${newNickname} 】！\n原玩家憑證已作廢，新玩家以相同房號與暱稱連入即可無縫接替。`);
    });

    // ⭐️ 法官切換極簡/智慧向導模式時即時同步狀態
    socket.on('host:mode_updated', ({ isSimpleMode: simple }) => {
      setIsSimpleMode(simple);
    });

    socket.on('error:message', (msg) => { setErrorMessage(msg); setTimeout(() => setErrorMessage(''), 3500); });

    return () => {
      socket.off('room:created');
      socket.off('room:joined');
      socket.off('host:reconnected');
      socket.off('player:reconnected');
      socket.off('error:reconnect_failed');
      socket.off('room:sync');
      socket.off('host:draft_ready');
      socket.off('game:started');
      socket.off('player:your_role');
      socket.off('host:game_active');
      socket.off('room:player_status_updated');
      socket.off('game:phase_changed');
      socket.off('game:sheriff_election_began');
      socket.off('game:sheriff_updated');
      socket.off('game:dawn_report');
      socket.off('game:wolf_exploded');
      socket.off('game:knight_dueled');
      socket.off('player:ghost_mode_unlocked');
      socket.off('player:ghost_mode_revoked');
      socket.off('room:vote_history_updated');
      socket.off('game:speech_queue_toggled');
      socket.off('game:speech_updated');
      socket.off('game:ended');
      socket.off('room:reset_to_lobby');
      socket.off('error:message');
      socket.off('host:substitute_success');
      socket.off('host:mode_updated'); // ⭐️ 清理解綁
      socket.off('player:your_dual_roles');
      socket.off('player:life_lost');
      socket.off('host:dual_roles_updated');
      socket.off('game:life_deducted');
    };
  }, [defaultDuration]);

  const clearSession = () => {
    localStorage.removeItem('f2f_role_type');
    localStorage.removeItem('f2f_room_code');
    localStorage.removeItem('f2f_host_token');
    localStorage.removeItem('f2f_player_token');
    setRoomCode('');
    setHostToken('');
    setPlayerToken('');
    setRoomData(null);
    setMySeat(null);
    setMyRole(null);
    setView('home');
  };

  const handleManualLeave = () => {
    if (window.confirm('確定要離開並退出目前房間嗎？')) {
      if (playerToken) socket.emit('player:leave_room', { roomCode, playerToken });
      clearSession();
    }
  };

  const handleSeatsChange = (newSeats) => {
    const num = Number(newSeats);
    setHostSeats(num);
    setEnableSheriff(num >= 10);
  };

  const handleCreateRoom = (e) => {
    e.preventDefault();
    if (enablePassword && !/^\d{4}$/.test(hostPassword)) { setErrorMessage('請設定剛好 4 位數純數字密碼'); return; }
    socket.emit('host:create_room', {
      totalSeats: Number(hostSeats),
      password: enablePassword ? hostPassword : '',
      enableSheriff,
      winRule,
      enableSubstitute,
      isSimpleMode,
      isDualRole // ⭐️ 傳入雙身份設定
    });
  };

  const handleJoinRoom = (e) => {
    e.preventDefault();
    if (!roomCode.trim() || roomCode.trim().length !== 6) { setErrorMessage('請輸入正確的 6 碼數字房號'); return; }
    if (!nickname.trim()) { setErrorMessage('請填寫暱稱'); return; }
    socket.emit('player:join_room', { roomCode: roomCode.trim(), nickname: nickname.trim(), password: playerPassword.trim() });
  };

  // ⭐️ 相機掃描 QR Code 成功後的回調處理（已校正為現有狀態變數）
  const handleQrScanSuccess = (decodedText) => {
    setShowScannerModal(false);
    try {
      let targetRoom = '';
      let targetPwd = '';

      if (decodedText.includes('room=')) {
        const urlParams = new URLSearchParams(decodedText.split('?')[1] || decodedText);
        targetRoom = urlParams.get('room') || '';
        targetPwd = urlParams.get('pwd') || '';
      } else if (decodedText.startsWith('{')) {
        const parsed = JSON.parse(decodedText);
        targetRoom = parsed.r || parsed.room || '';
        targetPwd = parsed.p || parsed.password || '';
      } else {
        targetRoom = decodedText.trim();
      }

      if (targetRoom) {
        setRoomCode(targetRoom);
        if (targetPwd) setPlayerPassword(targetPwd);

        if (nickname.trim()) {
          socket.emit('player:join_room', {
            roomCode: targetRoom,
            nickname: nickname.trim(),
            password: targetPwd || playerPassword
          });
        } else {
          setView('player_login');
          setErrorMessage('已識別房間！請輸入您的玩家暱稱以加入對局');
          setTimeout(() => setErrorMessage(''), 3000);
        }
      } else {
        alert('無法識別此 QR Code 的房間資訊');
      }
    } catch (e) {
      alert('QR Code 格式解析失敗');
    }
  };

  const handleConfirmToggle = () => {
    if (!confirmToggleSeat) return;
    socket.emit('host:toggle_player_status', { roomCode, hostToken, seatNumber: confirmToggleSeat });
    setConfirmToggleSeat(null);
  };

  const handleSeatClickInDraft = (seatNum) => {
    if (selectedUndrawnIndex !== null) {
      const seatRole = draftRoles[seatNum];
      const undrawnRole = undrawnRoles[selectedUndrawnIndex];
      if (seatRole && undrawnRole) {
        setDraftRoles((prev) => ({ ...prev, [seatNum]: undrawnRole }));
        setUndrawnRoles((prev) => {
          const next = [...prev];
          next[selectedUndrawnIndex] = seatRole;
          return next;
        });
        playSound(650, 'triangle', 0.1);
        socket.emit('host:swap_undrawn_role', { roomCode, hostToken, seatNumber: seatNum, undrawnIndex: selectedUndrawnIndex });
      }
      setSelectedUndrawnIndex(null);
      setSelectedSwapSeat(null);
    } else if (!selectedSwapSeat) {
      setSelectedSwapSeat(seatNum);
      playSound(520, 'sine', 0.05);
    } else if (String(selectedSwapSeat) === String(seatNum)) {
      setSelectedSwapSeat(null);
    } else {
      const seatA = selectedSwapSeat;
      const seatB = seatNum;
      const roleA = draftRoles[seatA];
      const roleB = draftRoles[seatB];
      setDraftRoles((prev) => ({
        ...prev,
        [seatA]: roleB,
        [seatB]: roleA
      }));
      playSound(650, 'triangle', 0.1);
      socket.emit('host:swap_draft_roles', { roomCode, hostToken, seatA, seatB });
      setSelectedSwapSeat(null);
    }
  };

  const handleUndrawnClickInDraft = (uIdx) => {
    if (selectedSwapSeat) {
      const seatRole = draftRoles[selectedSwapSeat];
      const undrawnRole = undrawnRoles[uIdx];
      if (seatRole && undrawnRole) {
        setDraftRoles((prev) => ({ ...prev, [selectedSwapSeat]: undrawnRole }));
        setUndrawnRoles((prev) => {
          const next = [...prev];
          next[uIdx] = seatRole;
          return next;
        });
        playSound(650, 'triangle', 0.1);
        socket.emit('host:swap_undrawn_role', { roomCode, hostToken, seatNumber: selectedSwapSeat, undrawnIndex: uIdx });
      }
      setSelectedSwapSeat(null);
      setSelectedUndrawnIndex(null);
    } else if (selectedUndrawnIndex === uIdx) {
      setSelectedUndrawnIndex(null);
    } else {
      setSelectedUndrawnIndex(uIdx);
      playSound(520, 'sine', 0.05);
    }
  };

  const handleRedraft = () => {
    socket.emit('host:redraft', { roomCode, hostToken });
    setSelectedSwapSeat(null);
    setSelectedUndrawnIndex(null);
    playSound(480, 'sine', 0.1);
  };

  const handleEnterNight = () => {
    socket.emit('host:start_night', { roomCode, hostToken });
    setGamePhase('night');
    setIsTimerActive(false);
    setGuardTarget(null);
    setWolfKillTarget(null);
    setWitchSaved(false);
    setWitchPoisonTarget(null);
    setSeerCheckTarget(null);
    // ⭐️ 極簡模式不彈出逐步向導彈窗，保持主持面板清爽
    if (!isSimpleMode) {
      setShowNightWizard(true);
    }
    playSound(260, 'sine', 0.4);
  };

  const handleExecuteKnightDuel = (knightSeat, targetSeat) => {
    socket.emit('host:knight_duel', {
      roomCode,
      hostToken,
      knightSeat,
      targetSeat
    });
  };

  const handleExecuteExplode = (seatNum) => {
    const role = draftRoles[seatNum] || '';
    const isWolf = role.includes('狼');
    if (!isWolf && !forceExplodeOverride) { setErrorMessage(`【防呆攔截】${seatNum} 號（${role}）非狼人身分，禁止自爆！`); return; }
    if (window.confirm(`確定要執行【 ${seatNum} 號（${role}）狼人自爆】嗎？`)) {
      socket.emit('host:wolf_explode', { roomCode, hostToken, seatNumber: seatNum, forceExplode: forceExplodeOverride });
      setShowExplodeModal(false);
      setForceExplodeOverride(false);
    }
  };

  const handleNightProceed = (casualties) => {
    if (witchSaved) setWitchAntidoteUsed(true);
    if (witchPoisonTarget) setWitchPoisonUsed(true);
    setLastGuardedSeat(guardTarget);
    if (roomData?.enableSheriff && !sheriffElectionDone) {
      setPendingCasualties(casualties);
      setShowNightWizard(false);
      socket.emit('host:wake_for_sheriff_election', { roomCode, hostToken });
      setShowSheriffElectionModal(true);
      setSheriffCandidates([]);
      setWithdrawnCandidates([]);
      setSheriffBallots({});
      setSheriffExtraVotes({});
    } else {
      socket.emit('host:resolve_night_dawn', { roomCode, hostToken, casualties });
      setShowNightWizard(false);
    }
  };

  const handleFinalizeSheriffAndDawn = (chosenSheriff) => {
    setSheriffElectionDone(true);
    socket.emit('host:resolve_night_dawn', { roomCode, hostToken, casualties: pendingCasualties, sheriffSeat: chosenSheriff || null });
    setShowSheriffElectionModal(false);
  };

  const handleSaveDayVoteRecord = () => {
    const nonZeroTargets = aliveSeats.filter((seat) => {
      const voters = aliveSeats.filter((v) => String(dayBallots[v]) === String(seat));
      const extra = dayExtraVotes[seat] || 0;
      return voters.length + extra > 0;
    });
    if (nonZeroTargets.length === 0 && Object.keys(dayBallots).length === 0 && Object.keys(dayExtraVotes).length === 0) {
      setErrorMessage('目前尚無任何有效放逐投票！'); return;
    }
    const records = nonZeroTargets.map((seat) => {
      const voters = aliveSeats.filter((v) => String(dayBallots[v]) === String(seat));
      let score = 0;
      voters.forEach((v) => { score += (String(v) === String(sheriffSeat)) ? 1.5 : 1; });
      const extra = dayExtraVotes[seat] || 0;
      return {
        target: seat,
        totalScore: score + extra,
        voters: voters.map((v) => ({ seat: v, isSheriff: Number(v) === Number(sheriffSeat) })),
        extra
      };
    });
    const abstains = aliveSeats.filter((v) => !dayBallots[v]);
    socket.emit('room:save_vote_record', {
      roomCode,
      record: { type: 'exile', title: `第 ${roomData?.dayNumber || 1} 天 白天放逐投票`, records, abstains }
    });
    alert('已成功儲存放逐投票紀錄（得 0 票者已排除）！');
  };

  const handleSaveSheriffVoteRecord = (tally, abstains) => {
    const nonZeroTargets = Object.keys(tally).filter((seat) => tally[seat].totalScore > 0);
    if (nonZeroTargets.length === 0) { setErrorMessage('目前尚無任何有效投票！'); return; }
    const records = nonZeroTargets.map((seat) => ({
      target: seat,
      totalScore: tally[seat].totalScore,
      voters: tally[seat].voters.map((v) => ({ seat: v, isSheriff: false })),
      extra: tally[seat].extra
    }));
    socket.emit('room:save_vote_record', {
      roomCode,
      record: { type: 'sheriff', title: `第 ${roomData?.dayNumber || 1} 天 警長競選投票`, records, abstains }
    });
    alert('已成功儲存警長競選投票紀錄（得 0 票者已排除）！');
  };

  const handleToggleSpeechQueue = (targetState) => {
    setEnableSpeechQueue(targetState);
    if (targetState && speechQueue.length === 0 && aliveSeats.length > 0) {
      const defaultQueue = aliveSeats.map(Number).sort((a, b) => a - b);
      setSpeechQueue(defaultQueue);
      setCurrentSpeaker(defaultQueue[0]);
      socket.emit('host:set_speech_queue', {
        roomCode,
        hostToken,
        startSeat: defaultQueue[0],
        direction: 'clockwise'
      });
    }

    socket.emit('host:toggle_speech_queue', {
      roomCode,
      hostToken,
      enabled: targetState
    });
  };

  const handleApplySpeechQueue = (startSeat, direction) => {
    setEnableSpeechQueue(true);
    const startNum = Number(startSeat);
    const aliveList = aliveSeats.map(Number).sort((a, b) => a - b);
    let queue = [];

    if (direction === 'clockwise') {
      const after = aliveList.filter((s) => s >= startNum);
      const before = aliveList.filter((s) => s < startNum);
      queue = [...after, ...before];
    } else {
      const before = aliveList.filter((s) => s <= startNum).sort((a, b) => b - a);
      const after = aliveList.filter((s) => s > startNum).sort((a, b) => b - a);
      queue = [...before, ...after];
    }

    setSpeechQueue(queue);
    setCurrentSpeaker(queue[0] || startNum);
    setTimerSeconds(defaultDuration);
    setIsTimerActive(true);

    socket.emit('host:set_speech_queue', {
      roomCode,
      hostToken,
      startSeat: startNum,
      direction
    });
  };

  const handleNextSpeaker = () => {
    if (!speechQueue || speechQueue.length === 0) return;
    const curIdx = speechQueue.indexOf(Number(currentSpeaker));
    const nextSpeaker = curIdx + 1 < speechQueue.length ? speechQueue[curIdx + 1] : null;
    setCurrentSpeaker(nextSpeaker);
    setTimerSeconds(defaultDuration);
    setIsTimerActive(true);
    socket.emit('host:next_speaker', { roomCode, hostToken });
  };

  const aliveSeats = Object.keys(playerStatus).filter((seat) => playerStatus[seat]?.isAlive);
  const allSeats = roomData ? Array.from({ length: roomData.totalSeats }, (_, i) => String(i + 1)) : [];
  const aliveWolves = aliveSeats.filter((s) => (draftRoles[s] || '').includes('狼'));
  const aliveVillagers = aliveSeats.filter((s) => draftRoles[s] === '平民');
  const aliveGods = aliveSeats.filter((s) => !(draftRoles[s] || '').includes('狼') && draftRoles[s] !== '平民');
  const aliveNonWolves = aliveSeats.filter((s) => !(draftRoles[s] || '').includes('狼'));
  const isCurrentPlayerDead = mySeat && playerStatus[mySeat] && !playerStatus[mySeat].isAlive;
  const isCurrentPlayerSheriff = mySeat && Number(mySeat) === Number(sheriffSeat);

  return (
    <div style={{ minHeight: '100vh', padding: '1.2rem', display: 'flex', flexDirection: 'column' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'bold' }}>
          <Radio size={20} color="var(--accent)" />
          <span>F2F Werewolf</span>
          {roomCode && <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>#{roomCode}</span>}
          {view === 'host_game' && (
            <span style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', borderRadius: '4px', background: gamePhase === 'night' ? '#3b82f630' : '#eab30830', color: gamePhase === 'night' ? '#60a5fa' : '#eab308', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
              {gamePhase === 'night' ? <MoonStar size={12} /> : <Sun size={12} />}
              {gamePhase === 'night' ? '夜晚進行中' : '白天'}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {view !== 'home' && (
            <button onClick={handleManualLeave} title="退出房間並清除快取" style={{ background: 'transparent', border: '1px solid var(--border-color)', color: '#ef4444', padding: '0.4rem 0.6rem', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.75rem' }}>
              <LogOut size={13} /> 退出
            </button>
          )}
          <button onClick={() => setTheme(theme === 'light' ? 'gray' : theme === 'gray' ? 'dark' : 'light')} style={{ background: 'var(--bg-card)', color: 'var(--text-main)', border: '1px solid var(--border-color)', padding: '0.4rem 0.8rem', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            {theme === 'light' && <Sun size={15} />}
            {theme === 'gray' && <Shield size={15} />}
            {theme === 'dark' && <Moon size={15} />}
            <span style={{ fontSize: '0.8rem' }}>{theme === 'light' ? '淺色' : theme === 'gray' ? '灰色' : '深色'}</span>
          </button>
        </div>
      </header>

      {errorMessage && <div style={{ background: '#ef4444', color: '#fff', padding: '0.75rem', borderRadius: '8px', textAlign: 'center', marginBottom: '1rem', fontSize: '0.9rem' }}>{errorMessage}</div>}
      {explodedBanner && <div style={{ background: 'rgba(239, 68, 68, 0.2)', border: '1px solid #ef4444', color: '#ef4444', padding: '0.8rem 1rem', borderRadius: '8px', textAlign: 'center', marginBottom: '1rem', fontSize: '0.95rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}><Flame size={20} /><span>{explodedBanner}</span></div>}
      {sheriffElectionBanner && <div style={{ background: 'rgba(234, 179, 8, 0.2)', border: '1px solid #eab308', color: '#eab308', padding: '0.8rem 1rem', borderRadius: '8px', textAlign: 'center', marginBottom: '1rem', fontSize: '0.95rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}><Award size={20} /><span>☀️ 天亮了！第一天・警長競選進行中，請上警選手準備發言！</span></div>}
      {dawnBanner && <div style={{ background: 'rgba(34, 197, 94, 0.2)', border: '1px solid #22c55e', color: '#22c55e', padding: '0.8rem 1rem', borderRadius: '8px', textAlign: 'center', marginBottom: '1rem', fontSize: '0.95rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}><Sunrise size={20} /><span>{dawnBanner}</span></div>}

      {/* 1. 首頁入口 */}
      {view === 'home' && (
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: '380px', margin: '0 auto', width: '100%', gap: '1.2rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <h1 style={{ fontSize: '2rem', marginBottom: '0.4rem' }}>終極面殺系統</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>輔助實體對局・零資訊洩漏</p>
          </div>
          <button onClick={() => setView('player_login')} style={{ padding: '1.2rem', borderRadius: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '1.1rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.8rem', cursor: 'pointer' }}>
            <User size={22} color="var(--accent)" /> 進入房間（玩家模式）
          </button>
          <button onClick={() => setView('host_setup')} style={{ padding: '1.2rem', borderRadius: '12px', border: '1px solid var(--accent)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '1.1rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.8rem', cursor: 'pointer' }}>
            <Play size={22} color="var(--accent)" /> 開房主持（法官模式）
          </button>
        </main>
      )}

      {/* 2. 法官開房設定 */}
      {view === 'host_setup' && (
        <form onSubmit={handleCreateRoom} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: '340px', margin: '0 auto', width: '100%', gap: '1rem' }}>
          <h2 style={{ textAlign: 'center' }}>建立新對局</h2>
          <div>
            <label style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>對局總人數</label>
            <select value={hostSeats} onChange={(e) => handleSeatsChange(e.target.value)} style={{ width: '100%', padding: '0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '1rem' }}>
              {[6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18].map((num) => <option key={num} value={num}>{num} 人局</option>)}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>勝利結算規則</label>
            <select value={winRule} onChange={(e) => setWinRule(e.target.value)} style={{ width: '100%', padding: '0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '0.95rem' }}>
              <option value="side_kill">🏆 屠邊規則（殺光神職或平民獲勝，主流）</option>
              <option value="all_kill">⚔️ 屠城規則（殺光全體好人獲勝）</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>法官主持模式（預設極簡）</label>
            <select value={isSimpleMode ? 'simple' : 'wizard'} onChange={(e) => setIsSimpleMode(e.target.value === 'simple')} style={{ width: '100%', padding: '0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '0.95rem' }}>
              <option value="simple">⚡ 極簡發牌模式（純文字發牌／手動控生死／無彈窗干擾・預設）</option>
              <option value="wizard">🧙 智慧向導模式（逐步引導守狼巫驗／自動算死訊晨報）</option>
            </select>
          </div>
          <div style={{ background: 'var(--bg-card)', padding: '0.8rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontWeight: 'bold' }}>
              <input
                type="checkbox"
                checked={isDualRole}
                onChange={(e) => setIsDualRole(e.target.checked)}
                style={{ width: '16px', height: '16px' }}
              />
              <span style={{ color: isDualRole ? '#eab308' : 'var(--text-main)' }}>
                🎭 啟用【雙身份・序位扣命模式】（一人雙牌／兩條命／查驗當前身分）
              </span>
            </label>
          </div>
          <div style={{ background: 'var(--bg-card)', padding: '0.8rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontWeight: 'bold' }}>
              <input type="checkbox" checked={enableSheriff} onChange={(e) => setEnableSheriff(e.target.checked)} style={{ width: '16px', height: '16px' }} />
              <Award size={16} color="#eab308" /><span>啟用警長競選（警徽）</span>
            </label>
          </div>
          <div style={{ background: 'var(--bg-card)', padding: '0.8rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontWeight: 'bold' }}>
              <input
                type="checkbox"
                checked={enableSubstitute}
                onChange={(e) => setEnableSubstitute(e.target.checked)}
                style={{ width: '16px', height: '16px' }}
              />
              <Users size={16} color="var(--accent)" />
              <span>啟用深夜動態頂替功能（允許中途更換手機/玩家）</span>
            </label>
          </div>
          <div style={{ background: 'var(--bg-card)', padding: '0.8rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontWeight: 'bold' }}>
              <input type="checkbox" checked={enablePassword} onChange={(e) => setEnablePassword(e.target.checked)} style={{ width: '16px', height: '16px' }} />
              啟用 4 位數進房密碼
            </label>
            {enablePassword && (
              <input type="text" maxLength={4} placeholder="輸入 4 碼數字密碼" value={hostPassword} onChange={(e) => setHostPassword(e.target.value.replace(/\D/g, ''))} style={{ marginTop: '0.6rem', width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-main)', fontSize: '1rem', letterSpacing: '4px', textAlign: 'center' }} />
            )}
          </div>
          <button type="submit" style={{ padding: '0.9rem', borderRadius: '8px', border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>生成遊戲房</button>
          <button type="button" onClick={() => setView('home')} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}>
            <ArrowLeft size={16} /> 返回首頁
          </button>
        </form>
      )}

      {/* 3. 玩家進房（⭐️ 第 4 步完成：整合相機掃描按鍵） */}
      {view === 'player_login' && (
        <form onSubmit={handleJoinRoom} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: '340px', margin: '0 auto', width: '100%', gap: '1rem' }}>
          <h2 style={{ textAlign: 'center', marginBottom: '0.5rem' }}>加入對局</h2>
          <input type="text" maxLength={6} placeholder="輸入 6 碼房號" value={roomCode} onChange={(e) => setRoomCode(e.target.value.replace(/\D/g, ''))} style={{ padding: '0.9rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '1.1rem', letterSpacing: '2px', textAlign: 'center' }} />
          <input type="text" placeholder="輸入您的暱稱" value={nickname} onChange={(e) => setNickname(e.target.value)} style={{ padding: '0.9rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '1rem' }} />
          <input type="text" maxLength={4} placeholder="4 碼密碼（若無留空）" value={playerPassword} onChange={(e) => setPlayerPassword(e.target.value.replace(/\D/g, ''))} style={{ padding: '0.9rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '0.95rem', letterSpacing: '2px', textAlign: 'center' }} />
          <button type="submit" style={{ padding: '0.9rem', borderRadius: '8px', border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>連入大廳</button>
          
          {/* ⭐️ 玩家相機掃碼快速填入按鍵 */}
          <button
            type="button"
            onClick={() => setShowScannerModal(true)}
            style={{
              width: '100%',
              padding: '0.8rem',
              borderRadius: '8px',
              border: '1px dashed var(--accent)',
              background: 'rgba(37, 99, 235, 0.08)',
              color: 'var(--accent)',
              fontSize: '0.9rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem'
            }}
          >
            <Camera size={18} /> 📷 掃描 QR 碼快速帶入
          </button>

          <button type="button" onClick={() => setView('home')} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}><ArrowLeft size={16} /> 返回</button>
        </form>
      )}

      {/* 4. 玩家端大廳 */}
      {view === 'player_lobby' && roomData && (
        <div style={{ maxWidth: '480px', margin: '0 auto', width: '100%' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.2rem' }}>
            <h2>房間 #{roomCode} 大廳</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{mySeat ? `您目前已入座【 ${mySeat} 號位 】` : '請點選下方空位入座'}</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1.5rem' }}>
            {Object.entries(roomData.seats).map(([seatNum, occupant]) => {
              const isMine = mySeat === Number(seatNum);
              const isTaken = Boolean(occupant) && !isMine;
              return (
                <button key={seatNum} onClick={() => !isTaken && socket.emit('player:select_seat', { roomCode, playerToken, targetSeat: Number(seatNum) })} disabled={isTaken} style={{ padding: '1.2rem 0.5rem', borderRadius: '10px', border: isMine ? '2px solid var(--accent)' : '1px solid var(--border-color)', background: isMine ? 'var(--accent)' : isTaken ? 'var(--bg-card)' : 'transparent', color: isMine ? '#ffffff' : isTaken ? 'var(--text-muted)' : 'var(--text-main)', opacity: isTaken ? 0.6 : 1, cursor: isTaken ? 'not-allowed' : 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{seatNum} 號</span>
                  <span style={{ fontSize: '0.75rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>{isMine ? '✓ 您的座位' : occupant ? occupant.nickname : '空位'}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. 玩家端遊戲中 */}
      {view === 'player_game' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', maxWidth: '440px', margin: '0 auto', width: '100%' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 'bold' }}>
                <span style={{ color: isCurrentPlayerDead ? '#ef4444' : 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  {isCurrentPlayerDead ? <Skull size={18} /> : <Lock size={16} />}
                  {mySeat} 號位 {isCurrentPlayerDead ? '（已倒牌）' : '（對局中）'}
                </span>
                {isCurrentPlayerSheriff && <span style={{ background: '#eab30825', color: '#eab308', border: '1px solid #eab308', padding: '0.15rem 0.45rem', borderRadius: '4px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}><Crown size={12} /> 警長</span>}
              </div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                {gameResult && <button onClick={() => setShowGameOverModal(true)} style={{ background: 'rgba(234, 179, 8, 0.2)', color: '#eab308', border: '1px solid #eab308', padding: '0.3rem 0.6rem', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', fontWeight: 'bold' }}><Trophy size={14} /> 局終結果</button>}
                <button onClick={() => setShowVoteHistoryModal(true)} style={{ background: 'var(--bg-card)', color: 'var(--text-main)', border: '1px solid var(--border-color)', padding: '0.3rem 0.6rem', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem' }}><History size={14} /> 歷史票型</button>
                <button onClick={() => setShowRoleGuideModal(true)} style={{ background: 'var(--bg-card)', color: 'var(--text-main)', border: '1px solid var(--border-color)', padding: '0.3rem 0.6rem', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem' }}><BookOpen size={14} /> 技能</button>
                <button onClick={() => setShowConfigModal(true)} style={{ background: 'var(--bg-card)', color: 'var(--text-main)', border: '1px solid var(--border-color)', padding: '0.3rem 0.6rem', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem' }}><Award size={14} /> 版型</button>
              </div>
            </div>

            {enableSpeechQueue && currentSpeaker && (
              <div style={{ background: 'rgba(37, 99, 235, 0.15)', border: '1px solid var(--accent)', color: 'var(--accent)', padding: '0.4rem 0.8rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 'bold', textAlign: 'center', marginBottom: '0.8rem' }}>
                🎤 目前正由【 {currentSpeaker} 號 】發言中
              </div>
            )}
          </div>

          {gamePhase === 'night' ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', background: '#000000', borderRadius: '16px', padding: '2rem', border: '1px solid #1e293b', margin: '1rem 0' }}>
              <MoonStar size={56} color="#60a5fa" style={{ marginBottom: '1.2rem', animation: 'pulse 2s infinite' }} />
              <h2 style={{ fontSize: '1.6rem', color: '#f8fafc', marginBottom: '0.5rem' }}>天黑請閉眼</h2>
              <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: '1.5' }}>夜間行動進行中<br />請放下手機並閉眼，身分卡已防窺鎖定</p>
            </div>
          ) : isCurrentPlayerDead && ghostAllRoles ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <div style={{ textAlign: 'center', marginBottom: '1.2rem' }}>
                <Ghost size={40} color="#a855f7" style={{ margin: '0 auto 0.5rem' }} />
                <h3 style={{ color: '#a855f7' }}>幽靈天眼觀戰已開啟</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>您已陣亡・全場身分已對您公開，請勿在現場場外發言</p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', maxHeight: '360px', overflowY: 'auto' }}>
                {Object.entries(ghostAllRoles).map(([seatNum, role]) => (
                  <div key={seatNum} style={{ padding: '0.6rem 0.4rem', borderRadius: '8px', background: 'var(--bg-card)', border: playerStatus[seatNum]?.isAlive ? '1px solid var(--border-color)' : '1px solid #ef444430', textAlign: 'center', opacity: playerStatus[seatNum]?.isAlive ? 1 : 0.6 }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{seatNum} 號 {Number(sheriffSeat) === Number(seatNum) && <Crown size={12} color="#eab308" />}</div>
                    <div style={{ fontWeight: 'bold', fontSize: '0.95rem', color: playerStatus[seatNum]?.isAlive ? 'var(--text-main)' : '#ef4444', margin: '0.2rem 0' }}>{role}</div>
                    <span style={{ fontSize: '0.7rem', color: playerStatus[seatNum]?.isAlive ? '#22c55e' : '#ef4444' }}>{playerStatus[seatNum]?.isAlive ? '存活' : '倒牌'}</span>
                  </div>
                ))}
              </div>
            </div>
                ) : roomData?.isDualRole && !isDualOrderLocked ? (
            /* ⭐️ 雙身份開局：30 秒序位排定面板 */
            <div style={{ background: 'var(--bg-card)', border: '2px solid #eab308', borderRadius: '16px', padding: '1.2rem', margin: 'auto 0', textAlign: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: '#eab308', fontWeight: 'bold', marginBottom: '0.3rem' }}>
                <Sparkles size={20} />
                <span style={{ fontSize: '1.1rem' }}>排定您的雙身份序位</span>
              </div>
              <div style={{ fontSize: '0.85rem', color: orderCountdown <= 5 ? '#ef4444' : 'var(--text-muted)', fontWeight: 'bold', marginBottom: '1rem' }}>
                ⏳ 剩餘思考時間：{orderCountdown} 秒（超時將自動鎖定）
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', marginBottom: '1.2rem' }}>
                {/* 第一身份（主命） */}
                <div style={{ flex: 1, padding: '0.8rem 0.4rem', borderRadius: '10px', background: 'rgba(34, 197, 94, 0.12)', border: '2px solid #22c55e' }}>
                  <span style={{ fontSize: '0.75rem', color: '#22c55e', fontWeight: 'bold' }}>1st 主命 (生效中)</span>
                  <div style={{ fontSize: '1.15rem', fontWeight: 'bold', marginTop: '0.3rem', color: (dualRoleOrder[0] || '').includes('狼') ? '#ef4444' : 'var(--text-main)' }}>
                    {dualRoleOrder[0] || '身分 A'}
                  </div>
                </div>

                {/* 對調按鈕 */}
                <button
                  type="button"
                  onClick={() => {
                    setDualRoleOrder((prev) => [prev[1], prev[0]]);
                    playSound(480, 'sine', 0.08);
                  }}
                  style={{ padding: '0.6rem', borderRadius: '50%', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-main)', cursor: 'pointer' }}
                  title="對調第一與第二身分"
                >
                  <Shuffle size={18} />
                </button>

                {/* 第二身份（底命） */}
                <div style={{ flex: 1, padding: '0.8rem 0.4rem', borderRadius: '10px', background: 'var(--bg-primary)', border: '2px dashed var(--border-color)', opacity: 0.85 }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 'bold' }}>2nd 底命 (待甦醒)</span>
                  <div style={{ fontSize: '1.15rem', fontWeight: 'bold', marginTop: '0.3rem', color: (dualRoleOrder[1] || '').includes('狼') ? '#ef4444' : 'var(--text-main)' }}>
                    {dualRoleOrder[1] || '身分 B'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleLockDualRoles(dualRoleOrder)}
                style={{ width: '100%', padding: '0.85rem', borderRadius: '10px', border: 'none', background: '#eab308', color: '#000', fontWeight: 'bold', fontSize: '1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
              >
                <Lock size={18} /> 確認並鎖定此順序
              </button>
            </div>
          ) : (
            /* 常規防窺長按看牌面板（支援雙身份展示） */
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem', margin: 'auto 0' }}>
              <div style={{ width: '260px', height: '190px', borderRadius: '16px', border: '2px dashed var(--border-color)', background: isRevealing ? 'var(--bg-card)' : 'transparent', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '1rem', textAlign: 'center' }}>
                {isRevealing ? (
                  roomData?.isDualRole ? (
                    <>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>雙身份配置情報</span>
                      <div style={{ marginTop: '0.4rem' }}>
                        <div style={{ fontSize: '0.75rem', color: '#22c55e', fontWeight: 'bold' }}>
                          ● 目前活著的生效身分：
                        </div>
                        <h2 style={{ fontSize: '1.6rem', color: 'var(--accent)', margin: '0.1rem 0 0.4rem' }}>
                          {myRole || dualRoleOrder[0]}
                        </h2>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          底牌備用身分：<strong>{dualRoleOrder[1]}</strong>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <Sparkles size={32} color="var(--accent)" style={{ marginBottom: '0.5rem' }} />
                      <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>您的真實身分</span>
                      <h2 style={{ fontSize: '2rem', color: 'var(--accent)', margin: '0.4rem 0' }}>{myRole}</h2>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>放開手指立即隱藏</span>
                    </>
                  )
                ) : (
                  <>
                    <Eye size={36} color="var(--text-muted)" style={{ marginBottom: '0.8rem' }} />
                    <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>身分已防窺遮蓋</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>長按下方按鍵顯現</span>
                  </>
                )}
              </div>
              <button
                onMouseDown={() => setIsRevealing(true)}
                onMouseUp={() => setIsRevealing(false)}
                onTouchStart={() => setIsRevealing(true)}
                onTouchEnd={() => setIsRevealing(false)}
                style={{ width: '100%', maxWidth: '280px', padding: '1.2rem', borderRadius: '14px', border: 'none', background: isRevealing ? 'var(--accent-hover)' : 'var(--accent)', color: '#fff', fontSize: '1.1rem', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', touchAction: 'none' }}
              >
                <Eye size={20} /> 長按查看身分
              </button>
            </div>
          )}

          {/* 版型查看彈窗 */}
          {showConfigModal && (() => {
            const getRoleCounts = (roles = []) => {
              const counts = {};
              roles.forEach((r) => {
                if (!r) return;
                counts[r] = (counts[r] || 0) + 1;
              });
              return Object.entries(counts).map(([name, count]) => ({ name, count }));
            };

            const classifyRoles = (groupedList) => {
              const wolves = [];
              const gods = [];
              const villagers = [];

              groupedList.forEach((item) => {
                if (item.name.includes('狼')) {
                  wolves.push(item);
                } else if (item.name === '平民') {
                  villagers.push(item);
                } else {
                  gods.push(item);
                }
              });

              return { wolves, gods, villagers };
            };

            const renderCampSection = (title, items, color, bg, border) => {
              if (!items || items.length === 0) return null;
              const totalCount = items.reduce((sum, item) => sum + item.count, 0);
              return (
                <div style={{ marginBottom: '0.6rem' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 'bold', color: color, marginBottom: '0.3rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>{title}</span>
                    <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>共 {totalCount} 席</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                    {items.map((item, idx) => (
                      <span
                        key={idx}
                        style={{
                          background: bg,
                          color: color,
                          border: `1px solid ${border}`,
                          padding: '0.25rem 0.6rem',
                          borderRadius: '6px',
                          fontSize: '0.85rem',
                          fontWeight: 'bold',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.2rem'
                        }}
                      >
                        {item.name} {item.count > 1 && <span style={{ opacity: 0.8, fontSize: '0.75rem' }}>×{item.count}</span>}
                      </span>
                    ))}
                  </div>
                </div>
              );
            };

            const isPoolMode = Boolean(roomData?.poolConfig?.isPoolMode);
            const standardRoles = boardConfig && boardConfig.length > 0 ? boardConfig : Object.values(draftRoles || {});

            return (
              <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', zIndex: 160 }}>
                <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '400px', border: '1px solid var(--border-color)', maxHeight: '85vh', overflowY: 'auto' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.6rem' }}>
                    <BookOpen size={20} color="var(--accent)" />
                    <h3 style={{ fontSize: '1.15rem' }}>本局板型配置情報</h3>
                  </div>

                  {isPoolMode ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.2rem' }}>
                      <div style={{ background: 'var(--bg-primary)', padding: '0.8rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#22c55e', marginBottom: '0.5rem' }}>
                          📌 固定必發身分（共 {roomData.poolConfig.guaranteedRoles.length} 席）：
                        </div>
                        {(() => {
                          const { wolves, gods, villagers } = classifyRoles(getRoleCounts(roomData.poolConfig.guaranteedRoles));
                          return (
                            <>
                              {renderCampSection('🐺 狼人陣營', wolves, '#ef4444', 'rgba(239, 68, 68, 0.12)', 'rgba(239, 68, 68, 0.3)')}
                              {renderCampSection('🛡️ 神職陣營', gods, '#38bdf8', 'rgba(56, 189, 248, 0.12)', 'rgba(56, 189, 248, 0.3)')}
                              {renderCampSection('👤 平民陣營', villagers, 'var(--text-main)', 'var(--bg-card)', 'var(--border-color)')}
                            </>
                          );
                        })()}
                      </div>

                      <div style={{ background: 'var(--bg-primary)', padding: '0.8rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#eab308', marginBottom: '0.5rem' }}>
                          🎲 非固定備選卡池（{roomData.poolConfig.totalPoolCount} 張中隨機盲抽 {roomData.poolConfig.neededFromPool} 張）：
                        </div>
                        {(() => {
                          const { wolves, gods, villagers } = classifyRoles(getRoleCounts(roomData.poolConfig.poolRoles));
                          return (
                            <>
                              {renderCampSection('🐺 備選狼人', wolves, '#ef4444', 'rgba(239, 68, 68, 0.12)', 'rgba(239, 68, 68, 0.3)')}
                              {renderCampSection('🛡️ 備選神職', gods, '#38bdf8', 'rgba(56, 189, 248, 0.12)', 'rgba(56, 189, 248, 0.3)')}
                              {renderCampSection('👤 備選平民', villagers, 'var(--text-main)', 'var(--bg-card)', 'var(--border-color)')}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  ) : (
                    <div style={{ background: 'var(--bg-primary)', padding: '0.8rem', borderRadius: '10px', border: '1px solid var(--border-color)', marginBottom: '1.2rem' }}>
                      {(() => {
                        const { wolves, gods, villagers } = classifyRoles(getRoleCounts(standardRoles));
                        return (
                          <>
                            {renderCampSection('🐺 狼人陣營', wolves, '#ef4444', 'rgba(239, 68, 68, 0.12)', 'rgba(239, 68, 68, 0.3)')}
                            {renderCampSection('🛡️ 神職陣營', gods, '#38bdf8', 'rgba(56, 189, 248, 0.12)', 'rgba(56, 189, 248, 0.3)')}
                            {renderCampSection('👤 平民陣營', villagers, 'var(--text-main)', 'var(--bg-card)', 'var(--border-color)')}
                          </>
                        );
                      })()}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowConfigModal(false)}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: 'none', background: 'var(--accent)', color: '#fff', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.95rem' }}
                  >
                    關閉
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 6. 法官端大廳（⭐️ 第 5 步完成：整合 QR Code 按鍵） */}
      {view === 'host_lobby' && roomData && (
        <div style={{ maxWidth: '600px', margin: '0 auto', width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <div>
              <h2>法官控制台</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginTop: '0.3rem' }}>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>房號：<strong style={{ color: 'var(--accent)', fontSize: '1.2rem', letterSpacing: '2px' }}>{roomCode}</strong></span>
                
                {/* ⭐️ 法官端展示進房二維碼按鈕 */}
                <button
                  type="button"
                  onClick={() => setShowHostQrModal(true)}
                  style={{
                    padding: '0.2rem 0.5rem',
                    borderRadius: '6px',
                    border: '1px solid var(--accent)',
                    background: 'rgba(37, 99, 235, 0.12)',
                    color: 'var(--accent)',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    fontSize: '0.75rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.2rem'
                  }}
                >
                  📱 QR Code
                </button>

                {roomData.enableSheriff && <span style={{ fontSize: '0.8rem', color: '#eab308', background: '#eab30820', border: '1px solid #eab308', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>已啟用警長</span>}
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', background: 'var(--bg-card)', border: '1px solid var(--border-color)', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>
                  {winRule === 'side_kill' ? '規則：屠邊' : '規則：屠城'}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              <Users size={18} /><span>已入座: {Object.values(roomData.seats).filter(Boolean).length} / {roomData.totalSeats}</span>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.6rem', marginBottom: '2rem' }}>
            {Object.entries(roomData.seats).map(([seatNum, occupant]) => (
              <div key={seatNum} style={{ padding: '0.8rem 0.5rem', borderRadius: '8px', border: occupant ? '1px solid var(--accent)' : '1px solid var(--border-color)', background: 'var(--bg-card)', textAlign: 'center' }}>
                <div style={{ fontWeight: 'bold', fontSize: '1rem', color: occupant ? 'var(--accent)' : 'var(--text-muted)' }}>{seatNum} 號</div>
                <div style={{ fontSize: '0.8rem', color: occupant ? 'var(--text-main)' : 'var(--text-muted)', marginTop: '0.2rem' }}>{occupant ? occupant.nickname : '（未入座）'}</div>
              </div>
            ))}
          </div>
          <button style={{ width: '100%', padding: '1.1rem', borderRadius: '10px', border: 'none', background: 'var(--accent)', color: '#ffffff', fontSize: '1.1rem', fontWeight: 'bold', cursor: 'pointer' }} onClick={() => { setRoleInputs([...(PRESETS[roomData.totalSeats] || Array(roomData.totalSeats).fill('平民'))]); setView('host_config'); }}>
            配置板型並進入發牌預覽
          </button>
        </div>
      )}

      {/* 7. 法官端：身分配置 */}
      {view === 'host_config' && roomData && (
        <BoardConfigView
          totalSeats={roomData.totalSeats}
          roleInputs={roleInputs}
          setRoleInputs={setRoleInputs}
          onBack={() => setView('host_lobby')}
          onGenerateDraft={({ roles, poolConfig }) => socket.emit('host:generate_draft', { roomCode, hostToken, roles, poolConfig })}
        />
      )}

      {/* 8. 法官端：草稿預覽 */}
      {view === 'host_draft' && (
        <div style={{ maxWidth: '640px', margin: '0 auto', width: '100%' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.2rem' }}>
            <h2>發牌草稿預覽</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              {selectedSwapSeat
                ? `已選中【 ${selectedSwapSeat} 號座位 】，點選另一座位或下方底牌即可「瞬間對調」`
                : selectedUndrawnIndex !== null
                ? `已選中未發放底牌【 ${undrawnRoles[selectedUndrawnIndex]} 】，點選上方任一座位即可對調入局`
                : '點選任意兩個座位（或點選下方未入局底牌）即可自由對調身分'}
            </p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.6rem', marginBottom: '1.2rem' }}>
            {Object.entries(draftRoles).map(([seatNum, roleName]) => {
              const isSelected = String(selectedSwapSeat) === String(seatNum);
              return (
                <div
                  key={seatNum}
                  onClick={() => handleSeatClickInDraft(seatNum)}
                  style={{
                    padding: '0.8rem 0.5rem',
                    borderRadius: '8px',
                    border: isSelected ? '2px solid #eab308' : '1px solid var(--border-color)',
                    background: isSelected ? 'rgba(234, 179, 8, 0.18)' : 'var(--bg-card)',
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {seatNum} 號 {roomData.seats[seatNum] ? `(${roomData.seats[seatNum].nickname})` : '(空)'}
                  </div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 'bold', color: roleName.includes('狼') ? '#ef4444' : 'var(--accent)', marginTop: '0.3rem' }}>
                    {roleName}
                  </div>
                </div>
              );
            })}
          </div>
          {undrawnRoles && undrawnRoles.length > 0 && (
            <div style={{ background: 'var(--bg-primary)', padding: '0.9rem 1rem', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#eab308', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Shuffle size={16} /> 備選池未入局底牌（共 {undrawnRoles.length} 張）：
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>點擊可與上方座位對調</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {undrawnRoles.map((roleName, uIdx) => {
                  const isSelected = selectedUndrawnIndex === uIdx;
                  return (
                    <button
                      key={uIdx}
                      type="button"
                      onClick={() => handleUndrawnClickInDraft(uIdx)}
                      style={{
                        padding: '0.4rem 0.75rem',
                        borderRadius: '8px',
                        border: isSelected ? '2px solid #eab308' : '1px dashed #64748b',
                        background: isSelected ? 'rgba(234, 179, 8, 0.25)' : 'var(--bg-card)',
                        color: isSelected ? '#eab308' : roleName.includes('狼') ? '#ef4444' : 'var(--text-main)',
                        fontWeight: 'bold',
                        fontSize: '0.85rem',
                        cursor: 'pointer'
                      }}
                    >
                      {roleName} {isSelected && '✓'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button type="button" onClick={() => setView('host_config')} style={{ flex: 1, padding: '0.85rem 0.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-main)', cursor: 'pointer', fontSize: '0.9rem' }}>
              重新配置
            </button>
            <button type="button" onClick={handleRedraft} style={{ flex: 1.2, padding: '0.85rem 0.5rem', borderRadius: '8px', border: '1px solid #38bdf8', background: 'rgba(56, 189, 248, 0.12)', color: '#38bdf8', fontWeight: 'bold', fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}>
              <RotateCcw size={15} /> 重新盲抽發放
            </button>
            <button type="button" onClick={() => socket.emit('host:launch_game', { roomCode, hostToken })} style={{ flex: 1.5, padding: '0.85rem 0.5rem', borderRadius: '8px', border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 'bold', fontSize: '0.95rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}>
              <CheckCircle size={17} /> 正式開局發牌
            </button>
          </div>
        </div>
      )}

      {/* 9. 法官端：主控台 */}
      {view === 'host_game' && (
        <div style={{ maxWidth: '640px', margin: '0 auto', width: '100%' }}>
          {/* 即時存活局勢天平 */}
          <div style={{ background: 'var(--bg-card)', padding: '0.6rem 1rem', borderRadius: '10px', border: '1px solid var(--border-color)', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
              <span style={{ color: '#ef4444' }}>🐺 狼人存活：{aliveWolves.length}</span>
              <span style={{ color: '#38bdf8' }}>🛡️ 神職存活：{aliveGods.length}</span>
              <span style={{ color: 'var(--text-muted)' }}>👤 平民存活：{aliveVillagers.length}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {/* ⭐️ 局內隨時切換極簡 / 向導模式 */}
              <button
                type="button"
                onClick={() => {
                  const nextMode = !isSimpleMode;
                  setIsSimpleMode(nextMode);
                  socket.emit('host:toggle_host_mode', { roomCode, hostToken, isSimpleMode: nextMode });
                }}
                style={{
                  padding: '0.25rem 0.6rem',
                  borderRadius: '6px',
                  border: isSimpleMode ? '1px solid #22c55e' : '1px solid #a855f7',
                  background: isSimpleMode ? 'rgba(34, 197, 94, 0.15)' : 'rgba(168, 85, 247, 0.15)',
                  color: isSimpleMode ? '#22c55e' : '#c084fc',
                  fontSize: '0.75rem',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                {isSimpleMode ? '⚡ 極簡模式' : '🧙 智慧向導'}
              </button>
              {gameResult ? (
                <button onClick={() => setShowGameOverModal(true)} style={{ padding: '0.3rem 0.6rem', borderRadius: '6px', border: 'none', background: '#eab308', color: '#000', fontWeight: 'bold', fontSize: '0.75rem', cursor: 'pointer' }}>🏆 局終復盤</button>
              ) : null}
            </div>
          </div>

          {/* ⭐️ 白天法官工具快捷列：極簡模式下僅保留轉盤 */}
          <div style={{ display: 'grid', gridTemplateColumns: isSimpleMode ? '1fr' : 'repeat(5, 1fr)', gap: '0.4rem', marginBottom: '0.8rem' }}>
            <button
              type="button"
              onClick={() => { setCustomWheelSeats(null); setWheelNumberMode('all'); setShowDualWheel(true); }}
              style={{
                padding: '0.65rem 0.5rem',
                borderRadius: '8px',
                border: '1px solid var(--accent)',
                background: 'rgba(37, 99, 235, 0.12)',
                color: 'var(--accent)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                fontSize: '0.85rem',
                fontWeight: 'bold'
              }}
            >
              <Compass size={18} color="var(--accent)" /> 轉盤
            </button>

            {!isSimpleMode && (
              <>
                <button
                  type="button"
                  onClick={() => setShowVoteModal(true)}
                  style={{ padding: '0.55rem 0.2rem', borderRadius: '8px', border: '1px solid var(--accent)', background: 'rgba(37, 99, 235, 0.12)', color: 'var(--accent)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem', fontSize: '0.75rem', fontWeight: 'bold' }}
                >
                  <Vote size={16} /> 計票簿
                </button>
                <button
                  type="button"
                  onClick={() => setShowVoteHistoryModal(true)}
                  style={{ padding: '0.55rem 0.2rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem', fontSize: '0.75rem', fontWeight: 'bold' }}
                >
                  <History size={16} /> 歷史票型
                </button>
                <button
                  type="button"
                  onClick={() => { setShowExplodeModal(true); setForceExplodeOverride(false); }}
                  style={{ padding: '0.55rem 0.2rem', borderRadius: '8px', border: '1px solid #ef4444', background: 'rgba(239, 68, 68, 0.12)', color: '#ef4444', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem', fontSize: '0.75rem', fontWeight: 'bold' }}
                >
                  <Flame size={16} /> ⚡自爆
                </button>
                {(() => {
                  const hasKnightInGame = Object.values(draftRoles).some((role) => role === '騎士');
                  return (
                    <button
                      type="button"
                      disabled={!hasKnightInGame}
                      onClick={() => setShowKnightDuelModal(true)}
                      title={hasKnightInGame ? '發動騎士決鬥' : '本局無騎士身分'}
                      style={{
                        padding: '0.55rem 0.2rem',
                        borderRadius: '8px',
                        border: hasKnightInGame ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                        background: hasKnightInGame ? 'rgba(56, 189, 248, 0.12)' : 'var(--bg-primary)',
                        color: hasKnightInGame ? '#38bdf8' : 'var(--text-muted)',
                        opacity: hasKnightInGame ? 1 : 0.45,
                        cursor: hasKnightInGame ? 'pointer' : 'not-allowed',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.2rem',
                        fontSize: '0.75rem',
                        fontWeight: 'bold'
                      }}
                    >
                      <Swords size={16} /> ⚔️決鬥
                    </button>
                  );
                })()}
              </>
            )}
          </div>

          <div style={{ background: 'var(--bg-card)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '1.2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'bold' }}>
                <Timer size={20} color="var(--accent)" />
                <span style={{ fontSize: '0.95rem' }}>發言計時</span>
                <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: timerSeconds <= 5 ? '#ef4444' : 'var(--accent)', marginLeft: '0.4rem', letterSpacing: '1px' }}>
                  {timerSeconds}s
                </span>
              </div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button
                  type="button"
                  onClick={() => setIsTimerActive(!isTimerActive)}
                  style={{ padding: '0.45rem 0.9rem', borderRadius: '6px', border: 'none', background: isTimerActive ? '#eab308' : 'var(--accent)', color: '#fff', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  {isTimerActive ? <Pause size={15} /> : <Play size={15} />}
                  <span>{isTimerActive ? '暫停' : '開始'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setIsTimerActive(false); setTimerSeconds(defaultDuration); }}
                  style={{ padding: '0.45rem 0.7rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-main)', cursor: 'pointer', fontSize: '0.85rem' }}
                >
                  重置
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.4rem', marginBottom: '0.4rem' }}>
              {[30, 60, 90, 120, 150].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    setDefaultDuration(sec);
                    setTimerSeconds(sec);
                    setIsTimerActive(false);
                  }}
                  style={{
                    padding: '0.35rem 0',
                    borderRadius: '6px',
                    border: '1px solid var(--border-color)',
                    background: defaultDuration === sec ? 'var(--accent)' : 'var(--bg-primary)',
                    color: defaultDuration === sec ? '#fff' : 'var(--text-muted)',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    fontWeight: defaultDuration === sec ? 'bold' : 'normal',
                    textAlign: 'center'
                  }}
                >
                  {sec}s
                </button>
              ))}
            </div>

            {/* 下半部：發言麥序隊列追蹤器控制區塊（極簡模式下不顯示） */}
            {!isSimpleMode && (
              <div style={{ marginTop: '0.8rem', paddingTop: '0.8rem', borderTop: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 'bold' }}>
                    <input
                      type="checkbox"
                      checked={enableSpeechQueue}
                      onChange={(e) => handleToggleSpeechQueue(e.target.checked)}
                      style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                    <span style={{ color: enableSpeechQueue ? 'var(--accent)' : 'var(--text-muted)' }}>
                      啟用白天發言麥序追蹤 {enableSpeechQueue ? '（已開啟）' : '（預設關閉）'}
                    </span>
                  </label>

                  {enableSpeechQueue && currentSpeaker && (
                    <button
                      type="button"
                      onClick={handleNextSpeaker}
                      style={{
                        padding: '0.25rem 0.65rem',
                        borderRadius: '6px',
                        border: 'none',
                        background: 'var(--accent)',
                        color: '#fff',
                        fontSize: '0.8rem',
                        fontWeight: 'bold',
                        cursor: 'pointer'
                      }}
                    >
                      下一位發言 ➔
                    </button>
                  )}
                </div>

                {enableSpeechQueue && speechQueue.length > 0 && (
                  <div style={{ marginTop: '0.6rem' }}>
                    <div style={{ fontSize: '0.8rem', color: 'var(--accent)', fontWeight: 'bold', marginBottom: '0.3rem' }}>
                      🎤 目前發言者：【 {currentSpeaker ? `${currentSpeaker} 號` : '發言完畢'} 】
                    </div>
                    <div style={{ display: 'flex', gap: '0.3rem', overflowX: 'auto', paddingBottom: '0.2rem' }}>
                      {speechQueue.map((seat, idx) => {
                        const isCurrent = Number(seat) === Number(currentSpeaker);
                        const isDone = speechQueue.indexOf(Number(currentSpeaker)) > idx || !currentSpeaker;
                        return (
                          <span
                            key={idx}
                            style={{
                              padding: '0.2rem 0.5rem',
                              borderRadius: '4px',
                              fontSize: '0.75rem',
                              fontWeight: 'bold',
                              background: isCurrent ? 'var(--accent)' : isDone ? 'rgba(255,255,255,0.05)' : 'var(--bg-primary)',
                              color: isCurrent ? '#fff' : isDone ? 'var(--text-muted)' : 'var(--text-main)',
                              border: isCurrent ? '1px solid var(--accent)' : '1px solid var(--border-color)',
                              opacity: isDone ? 0.45 : 1
                            }}
                          >
                            {seat}號
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 警徽管理操作卡：極簡模式下不顯示 */}
          {!isSimpleMode && roomData?.enableSheriff && (
            <div style={{ background: 'var(--bg-card)', padding: '0.75rem 1rem', borderRadius: '10px', border: '1px solid #eab30850', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'bold' }}>
                <Crown size={18} color="#eab308" />
                <span>目前警長：</span>
                {sheriffSeat ? <span style={{ color: '#eab308', fontSize: '1.05rem' }}>【 {sheriffSeat} 號位 】</span> : <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>（警徽已撕毀 / 無人當選）</span>}
              </div>
              <button onClick={() => setShowTransferBadgeModal(true)} style={{ padding: '0.3rem 0.7rem', borderRadius: '6px', border: '1px solid #eab308', background: 'transparent', color: '#eab308', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold' }}>移交／撕徽</button>
            </div>
          )}

          {/* ⭐️ 日夜流程卡（進入黑夜按鍵）：極簡模式下隱藏，僅在智慧向導模式下顯示 */}
          {!isSimpleMode && (
            <div 
              style={{ 
                background: gamePhase === 'night' ? 'linear-gradient(135deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.95))' : 'var(--bg-card)', 
                border: gamePhase === 'night' ? '1px solid #3b82f6' : '1px solid var(--border-color)', 
                padding: '0.9rem 1rem', 
                borderRadius: '12px', 
                marginBottom: '1.2rem', 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center' 
              }}
            >
              <div>
                <div style={{ fontWeight: 'bold', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem', color: gamePhase === 'night' ? '#60a5fa' : 'var(--text-main)' }}>
                  {gamePhase === 'night' ? <MoonStar size={18} /> : <Sun size={18} color="#eab308" />}
                  <span>{gamePhase === 'night' ? '🌙 目前黑夜進行中（玩家手機已遮蓋防漏光）' : '☀️ 目前白天發言與投票中'}</span>
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  智慧向導：點擊進入黑夜將喚醒向導精靈引導守狼巫驗與晨報。
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {gamePhase === 'night' ? (
                  <button 
                    type="button"
                    onClick={() => {
                      socket.emit('host:resolve_night_dawn', { roomCode, hostToken, casualties: [] });
                    }} 
                    style={{ 
                      padding: '0.65rem 1.1rem', 
                      borderRadius: '8px', 
                      border: 'none', 
                      background: '#eab308', 
                      color: '#000', 
                      fontSize: '0.85rem', 
                      fontWeight: 'bold', 
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}
                  >
                    <Sun size={16} /> 宣布天亮
                  </button>
                ) : (
                  <button 
                    type="button"
                    onClick={handleEnterNight} 
                    style={{ 
                      padding: '0.65rem 1.1rem', 
                      borderRadius: '8px', 
                      border: 'none', 
                      background: '#2563eb', 
                      color: '#fff', 
                      fontWeight: 'bold', 
                      fontSize: '0.85rem', 
                      cursor: 'pointer', 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '0.4rem', 
                      boxShadow: '0 2px 8px rgba(37,99,235,0.35)' 
                    }}
                  >
                    <MoonStar size={16} /> 進入黑夜
                  </button>
                )}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>點擊方格切換生死狀態（需確認）：</span>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>存活人數：{aliveSeats.length} / {roomData.totalSeats}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.6rem', marginBottom: '1.5rem' }}>
            {Object.entries(draftRoles).map(([seatNum, roleName]) => {
              const seatsObj = roomData?.seats || {};
              const occupant = seatsObj[seatNum] || null;
              const isOnline = Boolean(occupant && occupant.socketId);
              const isAlive = playerStatus[seatNum]?.isAlive;
              const isSheriff = Number(sheriffSeat) === Number(seatNum);
              const dual = playerDualRoles[seatNum]; // ⭐️ 讀取該座位之雙身份資料

              return (
                <div
                  key={seatNum}
                  onClick={() => setConfirmToggleSeat(seatNum)}
                  style={{
                    padding: '0.7rem 0.4rem',
                    borderRadius: '8px',
                    border: isAlive ? (isSheriff ? '2px solid #eab308' : '1px solid var(--border-color)') : '1px solid #ef4444',
                    background: isAlive ? 'var(--bg-card)' : 'rgba(239, 68, 68, 0.1)',
                    textAlign: 'center',
                    cursor: 'pointer',
                    position: 'relative'
                  }}
                >
                  {/* 網路連線燈 */}
                  <div style={{ position: 'absolute', top: '6px', left: '6px', display: 'flex', alignItems: 'center' }}>
                    <span
                      title={occupant ? (isOnline ? '手機連線良好' : '手機暫時中斷連線') : '空位'}
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: occupant ? (isOnline ? '#22c55e' : '#ef4444') : 'var(--text-muted)',
                        display: 'inline-block'
                      }}
                    />
                  </div>

                  {/* 警長標記 */}
                  {isSheriff && (
                    <span style={{ position: 'absolute', top: '4px', right: '6px', color: '#eab308', display: 'flex', alignItems: 'center', gap: '0.1rem', fontSize: '0.7rem', fontWeight: 'bold' }}>
                      <Crown size={12} /> 警長
                    </span>
                  )}

                  {/* 號碼與暱稱列 */}
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}>
                    <span>{seatNum} 號 {occupant ? `· ${occupant.nickname}` : '· 空位'}</span>
                    {(roomData?.enableSubstitute || enableSubstitute) && (
                      <button
                        type="button"
                        title="更換離場玩家（深夜動態頂替）"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSubstituteSeat(seatNum);
                          setSubstituteNameInput(occupant ? `${occupant.nickname}(替補)` : '');
                        }}
                        style={{
                          padding: '0.15rem 0.35rem',
                          borderRadius: '4px',
                          border: '1px solid var(--accent)',
                          background: 'rgba(37, 99, 235, 0.15)',
                          color: 'var(--accent)',
                          fontSize: '0.7rem',
                          fontWeight: 'bold',
                          cursor: 'pointer'
                        }}
                      >
                        ⇄ 頂替
                      </button>
                    )}
                  </div>

                  {/* ⭐️ 身分名稱：雙身份顯示兩行，單身分顯示原本大字 */}
                  {roomData?.isDualRole && dual ? (
                    <div style={{ margin: '0.35rem 0', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: dual.activeIndex === 0 ? '#22c55e' : '#64748b', textDecoration: dual.lives < 2 ? 'line-through' : 'none' }}>
                        1st: {dual.roles[0]} {dual.lives < 2 && '✗'}
                      </div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: dual.activeIndex === 1 && dual.lives > 0 ? '#22c55e' : 'var(--text-muted)' }}>
                        2nd: {dual.roles[1]} {dual.activeIndex === 1 && dual.lives > 0 && '✓'}
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: '1.1rem', fontWeight: 'bold', color: isAlive ? 'var(--accent)' : '#ef4444', margin: '0.3rem 0' }}>
                      {roleName}
                    </div>
                  )}

                  {/* ⭐️ 存活狀態與扣命操作按鍵 */}
                  <div style={{ fontSize: '0.75rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', color: isAlive ? '#22c55e' : '#ef4444' }}>
                    {roomData?.isDualRole && dual ? (
                      <>
                        <span>殘命: {dual.lives}/2</span>
                        {dual.lives === 2 && isAlive && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation(); // 阻止觸發生死彈窗
                              handleDeductLife(seatNum);
                            }}
                            style={{
                              padding: '0.15rem 0.4rem',
                              borderRadius: '4px',
                              border: '1px solid #ef4444',
                              background: 'rgba(239, 68, 68, 0.15)',
                              color: '#ef4444',
                              fontSize: '0.7rem',
                              fontWeight: 'bold',
                              cursor: 'pointer'
                            }}
                          >
                            💔 扣一命
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        {isAlive ? <Heart size={12} /> : <Skull size={12} />}
                        <span>{isAlive ? '存活' : '倒牌（出局）'}</span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button onClick={() => { if (window.confirm('確定要結束本局對局並返回大廳嗎？')) socket.emit('host:reset_to_lobby', { roomCode, hostToken }); }} style={{ width: '100%', padding: '0.9rem', borderRadius: '10px', border: '1px solid #ef4444', background: 'transparent', color: '#ef4444', fontSize: '0.95rem', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
            <RotateCcw size={18} /> 結束本局並返回大廳（解開房間鎖定）
          </button>
        </div>
      )}

      {/* 獨立彈窗群 */}
      <DualWheelModal
        isOpen={showDualWheel}
        onClose={() => setShowDualWheel(false)}
        wheelNumberMode={wheelNumberMode}
        setWheelNumberMode={setWheelNumberMode}
        customWheelSeats={customWheelSeats}
        aliveSeats={aliveSeats}
        allSeats={allSeats}
        playSound={playSound}
        onApplySpeechQueue={handleApplySpeechQueue}
      />

      <VoteHistoryModal
        isOpen={showVoteHistoryModal}
        onClose={() => setShowVoteHistoryModal(false)}
        voteHistory={voteHistory}
      />

      <WolfExplodeModal
        isOpen={showExplodeModal}
        onClose={() => setShowExplodeModal(false)}
        aliveWolves={aliveWolves}
        aliveNonWolves={aliveNonWolves}
        draftRoles={draftRoles}
        forceExplodeOverride={forceExplodeOverride}
        setForceExplodeOverride={setForceExplodeOverride}
        onExecuteExplode={handleExecuteExplode}
      />

      <KnightDuelModal
        isOpen={showKnightDuelModal}
        onClose={() => setShowKnightDuelModal(false)}
        aliveSeats={aliveSeats}
        draftRoles={draftRoles}
        onExecuteDuel={handleExecuteKnightDuel}
      />

      <DayVoteModal
        isOpen={showVoteModal}
        onClose={() => setShowVoteModal(false)}
        aliveSeats={aliveSeats}
        sheriffSeat={sheriffSeat}
        dayBallots={dayBallots}
        dayExtraVotes={dayExtraVotes}
        onAssignVote={(v, t) => setDayBallots((prev) => String(prev[v]) === String(t) ? (delete prev[v], { ...prev }) : { ...prev, [v]: t })}
        onAdjustExtra={(t, d) => setDayExtraVotes((prev) => { const n = Math.max(0, (prev[t] || 0) + d); if (n === 0) { delete prev[t]; return { ...prev }; } return { ...prev, [t]: n }; })}
        onResetVotes={() => { setDayBallots({}); setDayExtraVotes({}); }}
        onSaveRecord={handleSaveDayVoteRecord}
        onSendTiedToWheel={(tied) => { setCustomWheelSeats(tied); setWheelNumberMode('tied'); setShowVoteModal(false); setShowDualWheel(true); }}
        onOpenHistory={() => setShowVoteHistoryModal(true)}
      />

      <SheriffElectionModal
        isOpen={showSheriffElectionModal}
        aliveSeats={aliveSeats}
        sheriffCandidates={sheriffCandidates}
        withdrawnCandidates={withdrawnCandidates}
        onToggleCandidate={(s) => setSheriffCandidates((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s])}
        onToggleWithdraw={(s, e) => { e.stopPropagation(); setWithdrawnCandidates((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]); }}
        sheriffVoters={aliveSeats.filter((s) => !sheriffCandidates.includes(s))}
        sheriffBallots={sheriffBallots}
        sheriffExtraVotes={sheriffExtraVotes}
        onAssignSheriffVote={(v, t) => setSheriffBallots((prev) => String(prev[v]) === String(t) ? (delete prev[v], { ...prev }) : { ...prev, [v]: t })}
        onAdjustSheriffExtra={(t, d) => setSheriffExtraVotes((prev) => { const n = Math.max(0, (prev[t] || 0) + d); if (n === 0) { delete prev[t]; return { ...prev }; } return { ...prev, [t]: n }; })}
        onSaveRecord={handleSaveSheriffVoteRecord}
        onFinalize={handleFinalizeSheriffAndDawn}
        onOpenWheel={() => { setCustomWheelSeats(sheriffCandidates.filter((s) => !withdrawnCandidates.includes(s))); setWheelNumberMode('sheriff'); setShowDualWheel(true); }}
        onSendTiedToWheel={(tied) => { setCustomWheelSeats(tied); setWheelNumberMode('tied'); setShowDualWheel(true); }}
        onOpenHistory={() => setShowVoteHistoryModal(true)}
      />

      <NightWizardModal
        isOpen={showNightWizard}
        onClose={() => setShowNightWizard(false)}
        draftRoles={draftRoles}
        allSeats={allSeats}
        playerStatus={playerStatus}
        hasGuard={Object.values(draftRoles).some((r) => r === '守衛')}
        hasWitch={Object.values(draftRoles).some((r) => r === '女巫')}
        hasSeer={Object.values(draftRoles).some((r) => r === '預言家')}
        lastGuardedSeat={lastGuardedSeat}
        guardTarget={guardTarget}
        setGuardTarget={setGuardTarget}
        wolfKillTarget={wolfKillTarget}
        setWolfKillTarget={setWolfKillTarget}
        witchSaved={witchSaved}
        setWitchSaved={setWitchSaved}
        witchPoisonTarget={witchPoisonTarget}
        setWitchPoisonTarget={setWitchPoisonTarget}
        witchAntidoteUsed={witchAntidoteUsed}
        witchPoisonUsed={witchPoisonUsed}
        seerCheckTarget={seerCheckTarget}
        setSeerCheckTarget={setSeerCheckTarget}
        enableSheriff={roomData?.enableSheriff}
        sheriffElectionDone={sheriffElectionDone}
        onProceed={handleNightProceed}
      />

      {/* 移交/撕毀警徽 Modal */}
      {showTransferBadgeModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 125 }}>
          <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '380px', border: '1px solid #eab308' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#eab308', marginBottom: '0.5rem' }}><Crown size={22} /><h3>警徽移交／撕毀操作</h3></div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.2rem' }}>點選存活玩家將警徽移交，或直接撕毀警徽：</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', marginBottom: '1.2rem' }}>
              {aliveSeats.map((seat) => (
                <button key={seat} onClick={() => { socket.emit('host:update_sheriff', { roomCode, hostToken, targetSeat: seat }); setShowTransferBadgeModal(false); }} style={{ padding: '0.7rem 0.3rem', borderRadius: '8px', border: Number(sheriffSeat) === Number(seat) ? '2px solid #eab308' : '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-main)', fontWeight: 'bold', cursor: 'pointer' }}>{seat} 號</button>
              ))}
            </div>
            <button onClick={() => { socket.emit('host:update_sheriff', { roomCode, hostToken, targetSeat: null }); setShowTransferBadgeModal(false); }} style={{ width: '100%', padding: '0.8rem', borderRadius: '8px', border: '1px solid #ef4444', background: 'transparent', color: '#ef4444', fontWeight: 'bold', cursor: 'pointer' }}>撕毀警徽（無警長）</button>
          </div>
        </div>
      )}

      {/* 生死切換確認 Modal */}
      {confirmToggleSeat && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', zIndex: 100 }}>
          <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '14px', width: '100%', maxWidth: '340px', border: '1px solid var(--border-color)', textAlign: 'center' }}>
            <AlertCircle size={40} color={playerStatus[confirmToggleSeat]?.isAlive ? '#ef4444' : '#22c55e'} style={{ margin: '0 auto 0.8rem' }} />
            <h3 style={{ marginBottom: '0.5rem' }}>變更狀態確認</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
              確定要將【 <strong>{confirmToggleSeat} 號</strong>（{draftRoles[confirmToggleSeat]}）】切換為
              <strong style={{ color: playerStatus[confirmToggleSeat]?.isAlive ? '#ef4444' : '#22c55e' }}>{playerStatus[confirmToggleSeat]?.isAlive ? '【倒牌出局】' : '【恢復存活】'}</strong> 嗎？
            </p>
            <div style={{ display: 'flex', gap: '0.8rem' }}>
              <button onClick={() => setConfirmToggleSeat(null)} style={{ flex: 1, padding: '0.8rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-main)', cursor: 'pointer' }}>取消</button>
              <button onClick={handleConfirmToggle} style={{ flex: 1, padding: '0.8rem', borderRadius: '8px', border: 'none', background: playerStatus[confirmToggleSeat]?.isAlive ? '#ef4444' : '#22c55e', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>確認變更</button>
            </div>
          </div>
        </div>
      )}

      {/* 深夜動態頂替確認彈窗 */}
      {substituteSeat && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', zIndex: 110 }}>
          <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '14px', width: '100%', maxWidth: '360px', border: '1px solid var(--border-color)', textAlign: 'center' }}>
            <h3 style={{ marginBottom: '0.5rem', color: 'var(--accent)' }}>深夜動態頂替玩家</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
              即將替換【 <strong>{substituteSeat} 號</strong> 】玩家。<br />
              原玩家憑證將作廢，新玩家將<strong>完整繼承該座位身分與存活狀態</strong>。
            </p>
            <input
              type="text"
              placeholder="輸入接替新玩家的暱稱"
              value={substituteNameInput}
              onChange={(e) => setSubstituteNameInput(e.target.value)}
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-primary)',
                color: 'var(--text-main)',
                fontSize: '0.95rem',
                marginBottom: '1.2rem',
                textAlign: 'center'
              }}
            />
            <div style={{ display: 'flex', gap: '0.8rem' }}>
              <button
                type="button"
                onClick={() => { setSubstituteSeat(null); setSubstituteNameInput(''); }}
                style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-main)', cursor: 'pointer' }}
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetName = substituteNameInput.trim();
                  if (!targetName) {
                    alert('請填寫接替玩家的暱稱！');
                    return;
                  }

                  const targetSeat = substituteSeat;

                  setRoomData((prev) => {
                    if (!prev) return prev;
                    const nextSeats = { ...prev.seats };
                    if (nextSeats[targetSeat]) {
                      nextSeats[targetSeat] = {
                        ...nextSeats[targetSeat],
                        nickname: targetName,
                        socketId: null
                      };
                    }
                    return { ...prev, seats: nextSeats };
                  });

                  socket.emit('host:substitute_player', {
                    roomCode,
                    hostToken,
                    seatNumber: targetSeat,
                    newNickname: targetName
                  });

                  setSubstituteSeat(null);
                  setSubstituteNameInput('');
                }}
                style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}
              >
                確認替換
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 局終結算／身分復盤總表 Modal */}
      <GameOverModal
        isOpen={showGameOverModal}
        onClose={() => setShowGameOverModal(false)}
        gameResult={gameResult}
        allRoles={draftRoles}
        seats={roomData?.seats || {}}
        playerStatus={playerStatus}
        sheriffSeat={sheriffSeat}
        isHost={view.startsWith('host_')}
        onResetToLobby={() => socket.emit('host:reset_to_lobby', { roomCode, hostToken })}
      />
      
      {/* 角色技能與社團判例字典 Modal */}
      <RoleGuideModal
        isOpen={showRoleGuideModal}
        onClose={() => setShowRoleGuideModal(false)}
        currentBoardRoles={boardConfig && boardConfig.length > 0 ? boardConfig : Object.values(draftRoles)}
      />

      {/* ⭐️ 法官端大螢幕展示進房 QR Code Modal */}
      {showHostQrModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 200 }}>
          <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', width: '100%', maxWidth: '340px', border: '1px solid var(--border-color)', textAlign: 'center', position: 'relative' }}>
            <button
              onClick={() => setShowHostQrModal(false)}
              style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
            >
              <X size={20} />
            </button>
            <h3 style={{ marginBottom: '0.3rem' }}>現場玩家掃碼進房</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.2rem' }}>
              房號：<strong>#{roomCode}</strong> {roomData?.hasPassword ? `(密碼: ${roomData.password})` : ''}
            </p>
            <div style={{ background: '#fff', padding: '1rem', borderRadius: '12px', display: 'inline-block', marginBottom: '1rem' }}>
              <QRCodeSVG
                value={`${window.location.origin}/?room=${roomCode}${roomData?.hasPassword ? `&pwd=${roomData.password}` : ''}`}
                size={210}
                level="M"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowHostQrModal(false)}
              style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: 'none', background: 'var(--accent)', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}
            >
              關閉
            </button>
          </div>
        </div>
      )}

      {/* ⭐️ 玩家端調用相機掃描彈窗 */}
      <QrScannerModal
        isOpen={showScannerModal}
        onClose={() => setShowScannerModal(false)}
        onScanSuccess={handleQrScanSuccess}
      />
    </div>
  );
}