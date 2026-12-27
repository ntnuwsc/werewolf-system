const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const rooms = {};

function generateRoomCode() {
  let code;
  do {
    code = Math.floor(100000 + Math.random() * 900000).toString();
  } while (rooms[code]);
  return code;
}

function generateToken() {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function authenticateHost(room, socket, hostToken) {
  if (!room) return false;
  if (hostToken && room.hostToken === hostToken) {
    room.hostId = socket.id;
    return true;
  }
  return socket.id === room.hostId;
}

// 核心發牌抽取函式
function executeDraft(room, roles, poolConfig) {
  let finalSelectedRoles = [];
  let undrawnRoles = [];

  if (poolConfig && poolConfig.isPoolMode) {
    const { guaranteedRoles = [], poolRoles = [] } = poolConfig;
    const neededFromPool = room.totalSeats - guaranteedRoles.length;
    const shuffledPool = shuffleArray(poolRoles);
    const drawnFromPool = shuffledPool.slice(0, Math.max(0, neededFromPool));
    undrawnRoles = shuffledPool.slice(Math.max(0, neededFromPool));
    finalSelectedRoles = [...guaranteedRoles, ...drawnFromPool];

    room.poolConfig = {
      isPoolMode: true,
      guaranteedRoles,
      poolRoles,
      drawnFromPool,
      undrawnRoles,
      totalPoolCount: poolRoles.length,
      neededFromPool
    };
    room.rawConfig = { roles, poolConfig };
    room.boardConfig = [...roles];
  } else {
    finalSelectedRoles = [...roles];
    room.poolConfig = null;
    room.rawConfig = { roles, poolConfig: null };
    room.boardConfig = [...roles];
    undrawnRoles = [];
  }

  const shuffled = shuffleArray(finalSelectedRoles);
  room.draftRoles = {};
  for (let i = 1; i <= room.totalSeats; i++) {
    room.draftRoles[i] = shuffled[i - 1];
  }
  room.undrawnRoles = undrawnRoles;
  room.status = 'draft';

  return {
    draftRoles: room.draftRoles,
    undrawnRoles: room.undrawnRoles,
    boardConfig: room.boardConfig,
    poolConfig: room.poolConfig,
    rawConfig: room.rawConfig
  };
}

// 核心勝負判定函式（支援雙身份扣命）
function checkWinCondition(room) {
  if (!room || room.status !== 'in-game') return null;
  let aliveWolves = 0;
  let aliveGods = 0;
  let aliveVillagers = 0;
  for (let i = 1; i <= room.totalSeats; i++) {
    const status = room.playerStatus[i];
    if (!status || !status.isAlive) continue;

    // 取得目前生效的身分
    let currentRole = '';
    if (room.isDualRole && room.playerDualRoles && room.playerDualRoles[i]) {
      const p = room.playerDualRoles[i];
      currentRole = p.roles[p.activeIndex] || '';
    } else {
      currentRole = room.draftRoles[i] || '';
    }

    if (currentRole.includes('狼')) {
      aliveWolves++;
    } else if (currentRole === '平民') {
      aliveVillagers++;
    } else {
      aliveGods++;
    }
  }
  let winner = null;
  let reason = '';
  if (aliveWolves === 0) {
    winner = 'good';
    reason = '全體狼人已遭放逐出局，好人陣營獲勝！';
  } else if (room.winRule === 'side_kill') {
    if (aliveGods === 0) {
      winner = 'wolves';
      reason = '神職已全數倒牌（屠邊達成），狼人陣營獲勝！';
    } else if (aliveVillagers === 0) {
      winner = 'wolves';
      reason = '平民已全數倒牌（屠邊達成），狼人陣營獲勝！';
    }
  } else if (room.winRule === 'all_kill') {
    if (aliveGods === 0 && aliveVillagers === 0) {
      winner = 'wolves';
      reason = '好人陣營已全數陣亡（屠城達成），狼人陣營獲勝！';
    }
  }
  return winner ? { winner, reason, aliveWolves, aliveGods, aliveVillagers } : null;
}

// ⭐️ 所有 socket 事件必須包在此函式內部
io.on('connection', (socket) => {
  // 1. 主持人建立房間
  socket.on('host:create_room', ({ totalSeats = 12, password = '', enableSheriff = true, winRule = 'side_kill', enableSubstitute = false, isSimpleMode = true, isDualRole = false }) => {
    const roomCode = generateRoomCode();
    const hostToken = generateToken();
    const seats = {};
    for (let i = 1; i <= totalSeats; i++) {
      seats[i] = null;
    }
    const cleanPassword = /^\d{4}$/.test(password.trim()) ? password.trim() : null;
    rooms[roomCode] = {
      roomCode,
      hostId: socket.id,
      hostToken,
      status: 'lobby',
      phase: 'day',
      dayNumber: 1,
      totalSeats: Number(totalSeats),
      winRule,
      hasPassword: Boolean(cleanPassword),
      password: cleanPassword,
      enableSheriff: Boolean(enableSheriff),
      sheriffSeat: null,
      sheriffElectionDone: false,
      enableSpeechQueue: false,
      speechQueue: [],
      currentSpeakerIndex: 0,
      seats,
      players: {},
      draftRoles: {}, // 單身份相容
      undrawnRoles: [],
      boardConfig: [],
      playerStatus: {},
      voteHistory: [],
      poolConfig: null,
      rawConfig: null,
      gameResult: null,
      enableSubstitute: Boolean(enableSubstitute),
      isSimpleMode: Boolean(isSimpleMode),
      isDualRole: Boolean(isDualRole), // ⭐️ 啟用雙身份序位扣命模式
      playerDualRoles: {}, // { [seat]: { roles: ['預言家', '狼人'], activeIndex: 0, lives: 2, locked: false } }
      pendingSubstitutes: {}
    };
    socket.join(roomCode);
    socket.emit('room:created', { ...rooms[roomCode], hostToken });
    console.log(`[建立房間] 成功建立房間 #${roomCode} (雙身份: ${isDualRole})`);
  });

  // 2. 法官斷線重連
  socket.on('host:reconnect', ({ roomCode, hostToken }) => {
    const room = rooms[roomCode];
    if (!room || room.hostToken !== hostToken) {
      return socket.emit('error:reconnect_failed', '法官重連驗證失敗或房間已解散');
    }
    room.hostId = socket.id;
    socket.join(roomCode);

    socket.emit('host:reconnected', {
      room,
      hostToken: room.hostToken,
      status: room.status,
      phase: room.phase,
      dayNumber: room.dayNumber,
      seats: room.seats,
      finalRoles: room.draftRoles,
      undrawnRoles: room.undrawnRoles,
      boardConfig: room.boardConfig,
      playerStatus: room.playerStatus,
      enableSheriff: room.enableSheriff,
      sheriffSeat: room.sheriffSeat,
      sheriffElectionDone: room.sheriffElectionDone,
      enableSpeechQueue: room.enableSpeechQueue,
      speechQueue: room.speechQueue,
      currentSpeaker: room.speechQueue ? room.speechQueue[room.currentSpeakerIndex] : null,
      voteHistory: room.voteHistory,
      poolConfig: room.poolConfig,
      gameResult: room.gameResult,
      enableSubstitute: Boolean(room.enableSubstitute),
      isSimpleMode: Boolean(room.isSimpleMode), // ⭐️ 重連還原極簡模式狀態
    });
  });

  // 3. 玩家進房（支援頂替穿透）
  socket.on('player:join_room', ({ roomCode, nickname, password = '' }) => {
    const cleanRoomCode = roomCode.trim();
    const cleanNickname = nickname.trim();
    const room = rooms[cleanRoomCode];
    if (!room) return socket.emit('error:message', '找不到該房間，請確認 6 碼房號是否正確');
    if (room.hasPassword && (!password || password.trim() !== room.password)) {
      return socket.emit('error:message', '房間密碼錯誤，請輸入正確的 4 位數密碼');
    }

    const isSubstituteTarget = room.enableSubstitute && room.pendingSubstitutes && (cleanNickname in room.pendingSubstitutes);

    if (room.status !== 'lobby' && !isSubstituteTarget) {
      return socket.emit('error:message', '本局對局進行中，請等待本局結束回到大廳後再加入');
    }

    const playerToken = generateToken();
    socket.join(cleanRoomCode);

    if (isSubstituteTarget) {
      const assignedSeat = room.pendingSubstitutes[cleanNickname];
      delete room.pendingSubstitutes[cleanNickname];

      room.players[playerToken] = {
        playerToken,
        nickname: cleanNickname,
        seatNumber: assignedSeat,
        socketId: socket.id
      };

      room.seats[assignedSeat] = {
        socketId: socket.id,
        playerToken,
        nickname: cleanNickname
      };

      const role = room.draftRoles[assignedSeat] || null;
      const isDead = room.playerStatus[assignedSeat] && !room.playerStatus[assignedSeat].isAlive;

      socket.emit('player:reconnected', {
        roomCode: cleanRoomCode,
        room,
        mySeat: assignedSeat,
        myRole: role,
        status: room.status,
        phase: room.phase,
        boardConfig: room.boardConfig,
        playerStatus: room.playerStatus,
        sheriffSeat: room.sheriffSeat,
        enableSpeechQueue: room.enableSpeechQueue,
        speechQueue: room.speechQueue,
        currentSpeaker: room.speechQueue ? room.speechQueue[room.currentSpeakerIndex] : null,
        voteHistory: room.voteHistory,
        poolConfig: room.poolConfig,
        ghostAllRoles: isDead ? room.draftRoles : null,
        gameResult: room.gameResult
      });

      io.to(cleanRoomCode).emit('room:sync', room);
      return;
    }

    room.players[playerToken] = {
      playerToken,
      nickname: cleanNickname,
      seatNumber: null,
      socketId: socket.id
    };

    socket.emit('room:joined', { roomCode: cleanRoomCode, room, playerToken });
    io.to(cleanRoomCode).emit('room:sync', room);
  });

  // 4. 玩家斷線重連
  socket.on('player:reconnect', ({ roomCode, playerToken }) => {
    const room = rooms[roomCode];
    if (!room || !room.players[playerToken]) {
      return socket.emit('error:reconnect_failed', '重連失敗：無效的玩家憑證或對局已不存在');
    }

    const player = room.players[playerToken];
    player.socketId = socket.id;
    socket.join(roomCode);

    if (player.seatNumber && room.seats[player.seatNumber]) {
      room.seats[player.seatNumber].socketId = socket.id;
    }

    const seatNum = player.seatNumber;
    const role = seatNum ? (room.draftRoles[seatNum] || null) : null;
    const isDead = seatNum && room.playerStatus[seatNum] && !room.playerStatus[seatNum].isAlive;

    socket.emit('player:reconnected', {
      roomCode,
      room,
      mySeat: seatNum,
      myRole: role,
      status: room.status,
      phase: room.phase,
      boardConfig: room.boardConfig,
      playerStatus: room.playerStatus,
      sheriffSeat: room.sheriffSeat,
      enableSpeechQueue: room.enableSpeechQueue,
      speechQueue: room.speechQueue,
      currentSpeaker: room.speechQueue ? room.speechQueue[room.currentSpeakerIndex] : null,
      voteHistory: room.voteHistory,
      poolConfig: room.poolConfig,
      ghostAllRoles: isDead ? room.draftRoles : null,
      gameResult: room.gameResult
    });
  });

  // 4b. 玩家端 5 秒心跳 Ping 接收
  socket.on('player:ping', ({ roomCode, playerToken }) => {
    const room = rooms[roomCode];
    if (!room || !room.players[playerToken]) return;
    room.players[playerToken].lastPing = Date.now();
    room.players[playerToken].socketId = socket.id;
    socket.emit('player:pong');
  });

  // 4c. 法官端動態頂替
  socket.on('host:substitute_player', ({ roomCode, hostToken, seatNumber, newNickname }) => {
    const room = rooms[roomCode];
    if (!room) return socket.emit('error:message', '找不到該房間');
    if (!authenticateHost(room, socket, hostToken)) {
      return socket.emit('error:message', '法官權限驗證失敗，無法操作頂替');
    }

    const seatNum = Number(seatNumber);
    const cleanNickname = (newNickname || '').trim() || `替補(${seatNum}號)`;

    for (const [pToken, pData] of Object.entries(room.players)) {
      if (Number(pData.seatNumber) === seatNum) {
        if (pData.socketId) {
          io.to(pData.socketId).emit('error:reconnect_failed', '您已被法官安排替補接替離場');
        }
        delete room.players[pToken];
        break;
      }
    }

    room.seats[seatNum] = {
      socketId: null,
      playerToken: null,
      nickname: cleanNickname
    };

    if (!room.pendingSubstitutes) room.pendingSubstitutes = {};
    room.pendingSubstitutes[cleanNickname] = seatNum;

    io.to(roomCode).emit('room:sync', room);
    socket.emit('host:substitute_success', {
      seatNumber: seatNum,
      newNickname: cleanNickname
    });
  });

  // 5. 玩家選位
  socket.on('player:select_seat', ({ roomCode, playerToken, targetSeat }) => {
    const room = rooms[roomCode];
    if (!room || room.status !== 'lobby') return;
    const player = room.players[playerToken];
    if (!player) return;

    if (room.seats[targetSeat] && room.seats[targetSeat].playerToken !== playerToken) {
      return socket.emit('error:message', '該座位已被其他玩家選走！');
    }

    if (player.seatNumber) room.seats[player.seatNumber] = null;

    room.seats[targetSeat] = {
      socketId: socket.id,
      playerToken: player.playerToken,
      nickname: player.nickname
    };
    player.seatNumber = targetSeat;

    io.to(roomCode).emit('room:sync', room);
  });

  // 6. 生成草稿
  socket.on('host:generate_draft', ({ roomCode, hostToken, roles, poolConfig }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;
    const result = executeDraft(room, roles, poolConfig);
    socket.emit('host:draft_ready', result);
  });

  // 6b. 重新隨機發放
  socket.on('host:redraft', ({ roomCode, hostToken }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken) || !room.rawConfig) return;
    const result = executeDraft(room, room.rawConfig.roles, room.rawConfig.poolConfig);
    socket.emit('host:draft_ready', result);
  });

  // 7. 草稿對調
  socket.on('host:swap_draft_roles', ({ roomCode, hostToken, seatA, seatB }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken) || !room.draftRoles) return;
    const temp = room.draftRoles[seatA];
    room.draftRoles[seatA] = room.draftRoles[seatB];
    room.draftRoles[seatB] = temp;
    socket.emit('host:draft_ready', {
      draftRoles: room.draftRoles,
      undrawnRoles: room.undrawnRoles || [],
      boardConfig: room.boardConfig,
      poolConfig: room.poolConfig,
      rawConfig: room.rawConfig
    });
  });

  // 7b. 座位與底牌對調
  socket.on('host:swap_undrawn_role', ({ roomCode, hostToken, seatNumber, undrawnIndex }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken) || !room.draftRoles || !room.undrawnRoles) return;
    const seatRole = room.draftRoles[seatNumber];
    const undrawnRole = room.undrawnRoles[undrawnIndex];
    if (seatRole && undrawnRole) {
      room.draftRoles[seatNumber] = undrawnRole;
      room.undrawnRoles[undrawnIndex] = seatRole;
      socket.emit('host:draft_ready', {
        draftRoles: room.draftRoles,
        undrawnRoles: room.undrawnRoles,
        boardConfig: room.boardConfig,
        poolConfig: room.poolConfig,
        rawConfig: room.rawConfig
      });
    }
  });

  // 8. 正式發牌開局
  socket.on('host:launch_game', ({ roomCode, hostToken }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;

    room.status = 'in-game';
    room.phase = 'day';
    room.dayNumber = 1;
    room.sheriffSeat = null;
    room.sheriffElectionDone = false;
    room.playerStatus = {};
    room.voteHistory = [];
    room.gameResult = null;
    room.enableSpeechQueue = false;
    room.speechQueue = [];
    room.currentSpeakerIndex = 0;

    for (let i = 1; i <= room.totalSeats; i++) {
      room.playerStatus[i] = { isAlive: true };
    }

    io.to(roomCode).emit('game:started', {
      totalSeats: room.totalSeats,
      boardConfig: room.boardConfig,
      poolConfig: room.poolConfig,
      playerStatus: room.playerStatus,
      enableSheriff: room.enableSheriff,
      sheriffSeat: room.sheriffSeat,
      voteHistory: room.voteHistory
    });

    for (const [seatNum, occupant] of Object.entries(room.seats)) {
      if (occupant && occupant.socketId) {
        const assignedRole = room.draftRoles[seatNum] || '平民';
        io.to(occupant.socketId).emit('player:your_role', {
          seatNumber: Number(seatNum),
          role: assignedRole
        });
      }
    }

    socket.emit('host:game_active', {
      seats: room.seats,
      finalRoles: room.draftRoles,
      undrawnRoles: room.undrawnRoles || [],
      playerStatus: room.playerStatus,
      enableSheriff: room.enableSheriff,
      sheriffSeat: room.sheriffSeat,
      voteHistory: room.voteHistory,
      poolConfig: room.poolConfig,
      enableSubstitute: room.enableSubstitute,
      isSimpleMode: room.isSimpleMode, // ⭐️ 開局同步模式
    });
  });

  // ⭐️ 玩家排定雙身份序位並鎖定
  socket.on('player:lock_role_order', ({ roomCode, playerToken, orderedRoles }) => {
    const room = rooms[roomCode];
    if (!room || !room.isDualRole || !room.players[playerToken]) return;
    const seatNum = room.players[playerToken].seatNumber;
    if (!seatNum || !room.playerDualRoles[seatNum]) return;

    room.playerDualRoles[seatNum].roles = [...orderedRoles];
    room.playerDualRoles[seatNum].locked = true;
    
    // 更新當前生效身分
    room.draftRoles[seatNum] = orderedRoles[room.playerDualRoles[seatNum].activeIndex];

    // 同步給法官
    io.to(room.hostId).emit('host:dual_roles_updated', {
      playerDualRoles: room.playerDualRoles,
      draftRoles: room.draftRoles
    });
  });

  // ⭐️ 雙身份扣命：單獨扣減一條命（第一身份死亡，第二身份甦醒）
  socket.on('host:deduct_player_life', ({ roomCode, hostToken, seatNumber }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;
    const seat = Number(seatNumber);
    const p = room.playerDualRoles ? room.playerDualRoles[seat] : null;
    if (!p || p.lives <= 0) return;

    p.lives -= 1;
    if (p.lives === 1) {
      p.activeIndex = 1; // 轉移至第二身分
      room.draftRoles[seat] = p.roles[1];
      io.to(roomCode).emit('game:life_deducted', {
        seatNumber: seat,
        remainingLives: 1,
        deadRoleIndex: 0,
        playerDualRoles: room.playerDualRoles,
        playerStatus: room.playerStatus
      });
      // 通知該玩家第一身分倒牌
      const occupant = room.seats[seat];
      if (occupant && occupant.socketId) {
        io.to(occupant.socketId).emit('player:life_lost', {
          remainingLives: 1,
          activeRole: p.roles[1]
        });
      }
    } else if (p.lives === 0) {
      // 兩命全死，徹底淘汰
      room.playerStatus[seat].isAlive = false;
      io.to(roomCode).emit('room:player_status_updated', room.playerStatus);
      const occupant = room.seats[seat];
      if (occupant && occupant.socketId) {
        io.to(occupant.socketId).emit('player:ghost_mode_unlocked', { allRoles: room.draftRoles });
      }
    }

    const result = checkWinCondition(room);
    if (result) {
      room.gameResult = result;
      io.to(roomCode).emit('game:ended', { ...result, allRoles: room.draftRoles, seats: room.seats });
    }
  });
  
  // 9. 切換存活狀態
  socket.on('host:toggle_player_status', ({ roomCode, hostToken, seatNumber }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken) || !room.playerStatus[seatNumber]) return;

    room.playerStatus[seatNumber].isAlive = !room.playerStatus[seatNumber].isAlive;
    io.to(roomCode).emit('room:player_status_updated', room.playerStatus);

    const occupant = room.seats[seatNumber];
    if (occupant && occupant.socketId) {
      if (!room.playerStatus[seatNumber].isAlive) {
        io.to(occupant.socketId).emit('player:ghost_mode_unlocked', { allRoles: room.draftRoles });
      } else {
        io.to(occupant.socketId).emit('player:ghost_mode_revoked');
      }
    }

    const result = checkWinCondition(room);
    if (result) {
      room.gameResult = result;
      io.to(roomCode).emit('game:ended', { ...result, allRoles: room.draftRoles, seats: room.seats });
    }
  });

  // 10. 突發自爆
  socket.on('host:wolf_explode', ({ roomCode, hostToken, seatNumber, forceExplode = false }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;

    const role = room.draftRoles[seatNumber] || '';
    const isWolf = role.includes('狼');
    if (!isWolf && !forceExplode) {
      return socket.emit('error:message', `【防呆攔截】${seatNumber} 號（${role}）非狼人身分，禁止自爆！`);
    }

    if (room.playerStatus[seatNumber]) room.playerStatus[seatNumber].isAlive = false;

    io.to(roomCode).emit('game:wolf_exploded', {
      explodedSeat: seatNumber,
      explodedRole: role,
      playerStatus: room.playerStatus
    });

    const occupant = room.seats[seatNumber];
    if (occupant && occupant.socketId) {
      io.to(occupant.socketId).emit('player:ghost_mode_unlocked', { allRoles: room.draftRoles });
    }

    const result = checkWinCondition(room);
    if (result) {
      room.gameResult = result;
      io.to(roomCode).emit('game:ended', { ...result, allRoles: room.draftRoles, seats: room.seats });
    }
  });

  // 10b. 騎士決鬥
  socket.on('host:knight_duel', ({ roomCode, hostToken, knightSeat, targetSeat }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;

    const knightRole = room.draftRoles[knightSeat] || '';
    const targetRole = room.draftRoles[targetSeat] || '';
    const isTargetWolf = targetRole.includes('狼');

    let deadSeat = null;
    let deadRole = null;
    let duelResult = '';

    if (isTargetWolf) {
      deadSeat = targetSeat;
      deadRole = targetRole;
      duelResult = 'wolf_died';
    } else {
      deadSeat = knightSeat;
      deadRole = knightRole;
      duelResult = 'knight_died';
    }

    if (room.playerStatus[deadSeat]) {
      room.playerStatus[deadSeat].isAlive = false;
    }

    io.to(roomCode).emit('game:knight_dueled', {
      knightSeat,
      targetSeat,
      deadSeat,
      deadRole,
      duelResult,
      playerStatus: room.playerStatus
    });

    io.to(roomCode).emit('room:player_status_updated', room.playerStatus);

    const occupant = room.seats[deadSeat];
    if (occupant && occupant.socketId) {
      io.to(occupant.socketId).emit('player:ghost_mode_unlocked', { allRoles: room.draftRoles });
    }

    const result = checkWinCondition(room);
    if (result) {
      room.gameResult = result;
      io.to(roomCode).emit('game:ended', { ...result, allRoles: room.draftRoles, seats: room.seats });
    }
  });

  // 11. 進入黑夜模式
  socket.on('host:start_night', ({ roomCode, hostToken }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;
    room.phase = 'night';
    io.to(roomCode).emit('game:phase_changed', { phase: 'night' });
  });

  // 12. 首日警長競選天亮喚醒
  socket.on('host:wake_for_sheriff_election', ({ roomCode, hostToken }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;
    room.phase = 'day';
    io.to(roomCode).emit('game:phase_changed', { phase: 'day' });
    io.to(roomCode).emit('game:sheriff_election_began');
  });

  // 13. 天亮結算死訊
  socket.on('host:resolve_night_dawn', ({ roomCode, hostToken, casualties = [], sheriffSeat }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;

    room.phase = 'day';
    room.dayNumber += 1;
    if (typeof sheriffSeat !== 'undefined') {
      room.sheriffSeat = sheriffSeat;
      room.sheriffElectionDone = true;
    }

    casualties.forEach((seatNum) => {
      if (room.playerStatus[seatNum]) room.playerStatus[seatNum].isAlive = false;
      const occupant = room.seats[seatNum];
      if (occupant && occupant.socketId) {
        io.to(occupant.socketId).emit('player:ghost_mode_unlocked', { allRoles: room.draftRoles });
      }
    });

    io.to(roomCode).emit('game:phase_changed', { phase: 'day' });
    io.to(roomCode).emit('room:player_status_updated', room.playerStatus);
    if (typeof sheriffSeat !== 'undefined') {
      io.to(roomCode).emit('game:sheriff_updated', { sheriffSeat: room.sheriffSeat });
    }
    io.to(roomCode).emit('game:dawn_report', { casualties });

    const result = checkWinCondition(room);
    if (result) {
      room.gameResult = result;
      io.to(roomCode).emit('game:ended', { ...result, allRoles: room.draftRoles, seats: room.seats });
    }
  });

  // 14. 警徽移交／撕徽
  socket.on('host:update_sheriff', ({ roomCode, hostToken, targetSeat }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;
    room.sheriffSeat = targetSeat;
    io.to(roomCode).emit('game:sheriff_updated', { sheriffSeat: room.sheriffSeat });
  });

  // 15. 儲存投票紀錄
  socket.on('room:save_vote_record', ({ roomCode, record }) => {
    const room = rooms[roomCode];
    if (!room) return;
    if (!room.voteHistory) room.voteHistory = [];
    const now = new Date();
    const timeString = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    room.voteHistory.push({ ...record, id: Date.now().toString(), time: timeString });
    io.to(roomCode).emit('room:vote_history_updated', room.voteHistory);
  });

  // 16. 開關白天發言麥序隊列
  socket.on('host:toggle_speech_queue', ({ roomCode, hostToken, enabled }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;

    room.enableSpeechQueue = typeof enabled === 'boolean' ? enabled : !room.enableSpeechQueue;
    io.to(roomCode).emit('game:speech_queue_toggled', {
      enableSpeechQueue: room.enableSpeechQueue,
      speechQueue: room.speechQueue || [],
      currentSpeaker: room.speechQueue ? room.speechQueue[room.currentSpeakerIndex] : null
    });
  });

  // 17. 設定白天發言麥序隊列
  socket.on('host:set_speech_queue', ({ roomCode, hostToken, startSeat, direction }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;

    const aliveList = [];
    for (let i = 1; i <= room.totalSeats; i++) {
      if (room.playerStatus[i]?.isAlive) {
        aliveList.push(i);
      }
    }

    if (aliveList.length === 0) return;

    const startNum = Number(startSeat);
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

    room.enableSpeechQueue = true;
    room.speechQueue = queue;
    room.currentSpeakerIndex = 0;

    io.to(roomCode).emit('game:speech_updated', {
      enableSpeechQueue: room.enableSpeechQueue,
      speechQueue: room.speechQueue,
      currentSpeaker: room.speechQueue[0] || null
    });
  });

  // 18. 切換至下一位發言者
  socket.on('host:next_speaker', ({ roomCode, hostToken }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken) || !room.speechQueue) return;

    room.currentSpeakerIndex = (room.currentSpeakerIndex || 0) + 1;
    const currentSpeaker = room.speechQueue[room.currentSpeakerIndex] || null;

    io.to(roomCode).emit('game:speech_updated', {
      enableSpeechQueue: room.enableSpeechQueue,
      speechQueue: room.speechQueue,
      currentSpeaker
    });
  });

  // 19. 重置回大廳
  socket.on('host:reset_to_lobby', ({ roomCode, hostToken }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;

    room.status = 'lobby';
    room.phase = 'day';
    room.dayNumber = 1;
    room.sheriffSeat = null;
    room.sheriffElectionDone = false;
    room.draftRoles = {};
    room.undrawnRoles = [];
    room.boardConfig = [];
    room.playerStatus = {};
    room.voteHistory = [];
    room.poolConfig = null;
    room.rawConfig = null;
    room.gameResult = null;
    room.enableSpeechQueue = false;
    room.speechQueue = [];
    room.currentSpeakerIndex = 0;
    room.pendingSubstitutes = {};

    io.to(roomCode).emit('room:reset_to_lobby', room);
  });

  // ⭐️ 19b. 法官手動切換主持模式（極簡模式 / 智慧向導模式）
  socket.on('host:toggle_host_mode', ({ roomCode, hostToken, isSimpleMode }) => {
    const room = rooms[roomCode];
    if (!authenticateHost(room, socket, hostToken)) return;
    room.isSimpleMode = Boolean(isSimpleMode);
    socket.emit('host:mode_updated', { isSimpleMode: room.isSimpleMode });
  });

  // 20. 玩家離房
  socket.on('player:leave_room', ({ roomCode, playerToken }) => {
    const room = rooms[roomCode];
    if (!room) return;
    const player = room.players[playerToken];
    if (player) {
      if (room.status === 'lobby' && player.seatNumber) {
        room.seats[player.seatNumber] = null;
      }
      delete room.players[playerToken];
      io.to(roomCode).emit('room:sync', room);
    }
  });

  // 21. 斷線處理
  socket.on('disconnect', () => {
    for (const [code, room] of Object.entries(rooms)) {
      for (const player of Object.values(room.players)) {
        if (player.socketId === socket.id) {
          player.socketId = null;
          io.to(code).emit('room:sync', room);
          break;
        }
      }
    }
  });
}); // ⭐️ io.on('connection') 正確閉合在此處

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`伺服器運行中: http://localhost:${PORT}`);
});