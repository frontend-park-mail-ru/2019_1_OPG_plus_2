export default class Router {
	constructor({
		routes = {},
		mode = null,
		root = document.getElementById('application'),
	} = {}) {
		this.routes = routes;
		this.mode = mode === 'history' && !!(history.pushState) ? 'history' : 'hash';
		this.root = root;
		window.onpopstate = () => {
			this.navigate({path: location.pathname, data: this._state.data});
		};
	}

	// depth is the number of pages of the site to go back to
	get _state() {
		return history.state || {depth: 0, data: {}};
	}

	back() {
		if (this._state.depth > 0) {
			history.back();
		} else {
			this.navigate({path: '/', redirect: true});
		}
	}

	add({re = '/', handler} = {}) {
		this.routes[re] = handler;
	}

	navigate({path = '/', data = {}, redirect = false} = {}) {
		if (this.mode === 'history') {
			if (window.location.pathname !== path) {
				const depth = this._state.depth;
				if (redirect) {
					history.replaceState({depth, data}, null, path);
				}
				else {
					history.pushState({depth: depth + 1, data}, null, path);
				}
			}
			
			if (this.currentRoute) {
				this.currentRoute.close();
			}

			if (path.split('/')[1] === 'multiplayer') {
				const route = '/' + path.split('/')[1];
				const room = path.split('/')[2];
				
				this.currentRoute = this.routes[route];
				this.currentRoute.open({root: this.root, data: room});
				return;
			}

			if (!this.routes[path]) {
				this.currentRoute = this.routes['/notfound'];
				this.currentRoute.open({root: this.root, data: data});
				return;
			}

			this.currentRoute = this.routes[path];
			this.currentRoute.open({root: this.root, data: data});
		} else {
			window.location.href = window.location.href.replace(/#(.*)$/, '') + '#' + path;
		}
	}

	start() {
		if (this.mode === 'history') {
			this.navigate({path: location.pathname, data: this._state.data, redirect: true});
		}
	}
}
