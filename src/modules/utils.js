/**
 * Blacklist of tags for XSS protection
 * @type {string[]}
 */
const BLACKLIST_TAGS = [
    'iframe',
    'script',
];

/**
 * Whitelist of tags for XSS protection
 * @type {string[]}
 */
const WHITELIST_ATTRS = [
    'src',
    'alt',
];

/**
 * Regexp for validating tags
 * @type {RegExp}
 */
const R_TAG = /<(\w+)\s?(.*?)>.*?(<\/(.*?)>)?/;
/**
 * Regexp for validating attributes
 * @type {RegExp}
 */
const R_ATTRIBUTES = /(\w+\s*)=(\s*".*?")/g;
/**
 * Regexp for validating email
 * @type {RegExp}
 */
const emailRe = /^(([^<>()\[\]\.,;:\s@\"]+(\.[^<>()\[\]\.,;:\s@\"]+)*)|(\".+\"))@(([^<>()[\]\.,;:\s@\"]+\.)+[^<>()[\]\.,;:\s@\"]{2,})$/gi;
const nameRe = /^[\w.-_@$]{1,14}$/gi;

/**
 * Makes passed string safe
 * @param {string} unsafeString
 * @return {string}
 */
export function makeSafe(unsafeString = '') {
    return unsafeString
        .replace(R_TAG, (match, g1) => {
            return BLACKLIST_TAGS.includes(g1) ? '' : match;
        })
        .replace(R_ATTRIBUTES, (match, g1) => {
            return WHITELIST_ATTRS.includes(g1) ? match : '';
        })
        ;
}

/**
 * Validates email
 * @param {string} string
 * @return {boolean}
 */
export function validEmail(string = '') {
    string = string.toLowerCase();
    return !!string.match(emailRe);
}

/**
 * Validates login
 * @param {string} string
 * @return {boolean}
 */
export function validLogin(string = '') {
    string = string.toLowerCase();
    return !!string.match(nameRe);
}

/**
 * Validates password
 * @param {string} string
 * @return {boolean}
 */
export function validPassword(string = '') {
    return string.length > 5;
}

export const COLOR_NAMES = [
    '--primary-color', '--primary-text-color',
    '--primary-2-color', '--primary-2-text-color',
    '--primary-3-color', '--primary-3-text-color',
    '--secondary-color', '--secondary-text-color',
    '--secondary-2-color', '--secondary-2-text-color',
    '--secondary-3-color', '--secondary-3-text-color',
    '--bg-color', '--bg-text-color',
    '--bg-2-color', '--bg-2-text-color',
    '--bg-3-color', '--bg-3-text-color',
];