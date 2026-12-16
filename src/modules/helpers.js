/**
 * Extend element el with templates
 * @param {Element} el Element to extend with templates
 * @param {Array.<string>} templates Templates inserted into el with "beforeend" attribute
 */
export const genericBeforeEnd = (el, ...templates) => el.insertAdjacentHTML('beforeend', templates.join('\n'));

export function debounce(func, wait, immediate) {
    let timeout;
    return function () {
        let context = this, args = arguments;
        let later = function () {
            timeout = null;
            if (!immediate) func.apply(context, args);
        };
        let callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        if (callNow) func.apply(context, args);
    };
}

export function throttle(func, ms) {

    let isThrottled = false,
        savedArgs,
        savedThis;

    function wrapper() {

        if (isThrottled) {
            savedArgs = arguments;
            savedThis = this;
            return;
        }

        func.apply(this, arguments);

        isThrottled = true;

        setTimeout(function () {
            isThrottled = false;
            if (savedArgs) {
                wrapper.apply(savedThis, savedArgs);
                savedArgs = savedThis = null;
            }
        }, ms);
    }

    return wrapper;
}

export function getColors() {
    try {
        let colors = JSON.parse(window.localStorage.getItem('colors'));
        let variables = JSON.parse(window.localStorage.getItem('color_names'));

        if (colors && variables) {
            let root = document.documentElement;
            setColors({root: root, colors: colors, variables: variables});
        }
    } catch (e) {
        console.error("Unknown theme in local storage: " + e);
    }
}

export function setColors({root = {}, colors = [], variables = []} = {}) {
    if (!root || !root.style || !root.style.setProperty) {
        return;
    }
    variables.forEach((item, i) => {
        root.style.setProperty(item, colors[i]);
    });
}

export function resetColors({root = {}, variables = []} = {}) {
    if (!root || !root.style || !root.style.setProperty) {
        return;
    }
    variables.forEach((item) => {
        root.style.removeProperty(item);
    });
}

export const copyToClipboard = str => {
    const el = document.createElement('textarea');
    el.value = str;
    el.setAttribute('readonly', '');
    el.style.position = 'absolute';
    el.style.left = '-9999px';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
};
