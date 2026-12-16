import Model from './model';
import { EventEmitterMixin } from '../event_emitter';
import Game from '../../modules/game';
import User from '../../modules/user.js';
import API from '../../modules/API';
import { INIT_EVENT, 
         START_GAME,
         END_DOWN_EVENT,
         FINISH_STEP_EVENT,
         END_OVER_BLOCK_EVENT,
         INIT_ERROR_EVENT,
         STOP_GAME } from '../../modules/events';

// The server waits for a disconnected player for 15 seconds
const RECONNECT_DELAY = 2000;
const MAX_RECONNECTS = 6;

export default class MultiplayerModel extends EventEmitterMixin(Model) {
	constructor() {
        super();
        this.me = null;
    }
    
    openConnection({root = {}, path = ''} = {}) {
        const ws = new WebSocket(path);
        this._ws = ws;

        ws.onopen = () => {
            this.me = User._username;
            ws.send(JSON.stringify({
                user: User._username,
                avatar: User._avatar,
                type: 'register',
            }));
        };

        ws.onmessage = (event) => {
            event.data.split('\n').forEach(str => {
                if (this._ws === ws) {
                    this.handleMessage({root, message: JSON.parse(str)});
                }
            });
        };

        ws.onclose = () => {
            if (this._ws === ws) {
                this.handleClose({root, path});
            }
        };
    }

    handleMessage({root = {}, message = {}} = {}) {
        if (message.type === 'register') {
            this._isJoined = true;
            this._reconnects = 0;
            this.emit(INIT_EVENT, {root, wait: true});
        } else if (message.type === 'game' && message.user !== this.me) {
            this.handleEnemyStep(message);
        } else if (message.type === 'event') {
            this.handleEvent({root, type: message.data.event_type, data: message.data.event_data});
        }
    }

    handleEvent({root = {}, type = '', data = {}} = {}) {
        switch (type) {
        case 'ready':
            this.startGame(data);
            break;
        case 'win':
            this._ws = null;
            this._game = null;
            this.emit(FINISH_STEP_EVENT, {
                me: this.me,
                winner: data.winner,
                inc: data.score_inc,
                dec: data.score_dec,
                old: User._score,
            });
            break;
        case 'replaced':
            this.stop({root, message: 'Game is open in another tab'});
            break;
        case 'room_close':
            this.stop({root, message: 'Room is closed'});
            break;
        case 'error':
            if (!this._game) {
                this.stop({root, message: data.charAt(0).toUpperCase() + data.slice(1)});
            }
            break;
        }
    }

    handleClose({root = {}, path = ''} = {}) {
        if (!this._isJoined) {
            this.stop({root, message: 'Room not found'});
        } else if (this._reconnects < MAX_RECONNECTS) {
            this._reconnects++;
            const session = this._session;
            setTimeout(() => {
                if (this._session === session) {
                    this.openConnection({root, path});
                }
            }, RECONNECT_DELAY);
        } else {
            this.stop({root, message: 'Connection is lost'});
        }
    }

    stop({root = {}, message = ''} = {}) {
        this._ws = null;
        this._game = null;
        this.emit(STOP_GAME, {root, message});
    }

    handleEnemyStep(message) {
        if (!message.data.coords) {
            return;
        }
        let blocks = this.getBlockArray({arr: message.data.coords});
        this._game.blocks = blocks
        if (Math.abs(blocks[0] - blocks[1]) < 5) {
            blocks.splice(1, 0, ...this._game.getMissX(blocks[0], blocks[1]));
        } else {
            blocks.splice(1, 0, ...this._game.getMissY(blocks[0], blocks[1]));
        }
        this._game.changeSide();
        this.emit(FINISH_STEP_EVENT, {
            player: message.user === this._game._listeners[0] ? 'Player1' : 'Player2', 
            whoseTurn: this._game.getWhoseTurn(),
            steps: blocks,
        })
    }

    startGame({players = [], field = [], locked = [], whose_turn = ''} = {}) {
        if (this.me === players[1].username) {
            players.reverse();
        }

        const disableBlocks = this.getBlockArray({arr: locked});
        const steps = players.map(player => this.getPlayerBlocks({field, username: player.username}));

        this._game = new Game({
            listeners: players.map(player => player.username),
            firstStep: whose_turn,
            disableBlocks: disableBlocks,
        });
        this._game.restore(steps);

        this.emit(START_GAME, {
            wait: false, 
            whoseTurn: this._game.getWhoseTurn(), 
            me: this.me,
            players: players,
            disableBlocks: disableBlocks,
            steps: steps,
        });
    }

    // The server counts the normal closure as leaving the game
    close() {
        const ws = this._ws;
        this._session = null;
        this._ws = null;
        this._game = null;
        if (ws) {
            ws.close(1000);
        }
    }

	init({root = {}, data = {}} = {}) {
        const session = {};
        this._session = session;
        this._game = null;
        this._isJoined = false;
        this._reconnects = 0;

        API.getUser()
		.then((user) => {
            if (this._session === session) {
                User.set(user);
                this.openConnection({root: root, path: `${HOST_MULTIPLAYER_WS}/${data}/room`});
            }
		})
		.catch(() => {
            if (this._session === session) {
                this.emit(INIT_ERROR_EVENT);
            }
		});
	}

	doStartStep({block = null} = {}) {
        if (!this._game) {
            return;
        }

        let ans = false;

        if (this._game.getWhoseTurnListener() === this.me) {
            ans = this._game.doStartStep({block});
        }

		this.emit(END_DOWN_EVENT, {player: this._game.getWhoseTurn(), ans: ans});
	}

	doOverStep({block = null} = {}) {
        if (!this._game) {
            return;
        }

		let ans = this._game.doStep({block});
		this.emit(END_OVER_BLOCK_EVENT, {player: this._game.getWhoseTurn(), ans: ans, steps: this._game.steps});
	}

	doFinishStep({block = null} = {}) {
        if (!this._game) {
            return;
        }

        let ans = this._game.doFinishStep({block}); // вернет true, если ход можно закончить
        
        if (ans) { 
            let coords = this._game.multSteps.map(block => {
                return [parseInt(block / 5, 10), parseInt(block % 5, 10)];
            })

            this._ws.send(JSON.stringify({
                user: this.me,
                type: 'game',
                data: {
                    coords: [
                        {
                            x: coords[0][0], 
                            y: coords[0][1],
                        },
                        {
                            x: coords[coords.length - 1][0], 
                            y: coords[coords.length - 1][1],
                        },
                    ],
                }
            }));

            this._game.multSteps = {};
            this.emit(FINISH_STEP_EVENT, {player: this._game.getWhoseTurn(), steps: []});
        }
    }
    
    getPlayerBlocks({field = [], username = ''} = {}) {
        const coords = [];
        field.forEach((row, y) => row.forEach((owner, x) => {
            if (owner === username) {
                coords.push({x, y});
            }
        }));
        return this.getBlockArray({arr: coords});
    }

    getBlockArray({arr = []} = {}) {
        if (arr) { 
            return arr.map(item => {
            return item.x * 5 + item.y;
            })
        } else {
            return [];
        }
    }
}