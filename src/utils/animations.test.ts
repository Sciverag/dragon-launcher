import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import {
    getElement,
    toggleClass,
    removeClasses,
    playAnimationSequence,
    playTransitionAnimation,
    animateMultipleSelectors,
    clearAnimationClasses,
    navigateWithTransition,
} from './animations';

describe('animations', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const createElement = (selector: string) => {
        const div = document.createElement('div');
        div.className = selector.replace('#', '').replace('.', '');
        div.id = selector.includes('#') ? selector.replace('#', '') : '';
        document.body.appendChild(div);
        return div;
    };

    describe('getElement', () => {
        test('returns element when found', () => {
            const element = createElement('#test');
            expect(getElement('#test')).toBe(element);
        });
    });

    describe('toggleClass', () => {
        test('adds class without removing', () => {
            const element = createElement('#test');
            toggleClass('#test', 'active');
            expect(element.classList.contains('active')).toBe(true);
        });

        test('adds and removes classes', () => {
            const element = createElement('#test');
            element.classList.add('old-class');
            toggleClass('#test', 'new-class', 'old-class');
            expect(element.classList.contains('new-class')).toBe(true);
            expect(element.classList.contains('old-class')).toBe(false);
        });
    });

    describe('removeClasses', () => {
        test('removes multiple classes', () => {
            const element = createElement('#test');
            element.classList.add('class1', 'class2', 'class3');
            removeClasses('#test', 'class1', 'class3');
            expect(element.classList.contains('class1')).toBe(false);
            expect(element.classList.contains('class2')).toBe(true);
            expect(element.classList.contains('class3')).toBe(false);
        });
    });

    describe('playAnimationSequence', () => {
        test('calls addClasses for all selectors', () => {
            createElement('#el1');
            createElement('#el2');
            const addClasses = vi.fn();

            playAnimationSequence(['#el1', '#el2'], addClasses);
            expect(addClasses).toHaveBeenCalledTimes(2);
            expect(addClasses).toHaveBeenCalledWith('#el1');
            expect(addClasses).toHaveBeenCalledWith('#el2');
        });

        test('calls removeClasses after timeout', () => {
            createElement('#el1');
            const addClasses = vi.fn();
            const removeClassesFn = vi.fn();

            playAnimationSequence(['#el1'], addClasses, removeClassesFn);
            expect(removeClassesFn).not.toHaveBeenCalled();

            vi.advanceTimersByTime(1);
            expect(removeClassesFn).toHaveBeenCalledWith('#el1');
        });
    });

    describe('playTransitionAnimation', () => {
        test('handles single selector string', () => {
            const element = createElement('#test');
            playTransitionAnimation('#test', 500);

            expect(element.classList.contains('reverse-animation')).toBe(true);
            expect(element.classList.contains('hidden')).toBe(true);

            vi.advanceTimersByTime(1);
            expect(element.classList.contains('hidden')).toBe(false);
        });

        test('handles array of selectors', () => {
            const el1 = createElement('#el1');
            const el2 = createElement('#el2');

            playTransitionAnimation(['#el1', '#el2']);

            expect(el1.classList.contains('reverse-animation')).toBe(true);
            expect(el2.classList.contains('reverse-animation')).toBe(true);

            vi.advanceTimersByTime(1);
            expect(el1.classList.contains('hidden')).toBe(false);
            expect(el2.classList.contains('hidden')).toBe(false);
        });
    });

    describe('animateMultipleSelectors', () => {
        test('adds class to multiple selectors', () => {
            const el1 = createElement('#el1');
            const el2 = createElement('#el2');

            animateMultipleSelectors(['#el1', '#el2'], 'animate');

            expect(el1.classList.contains('animate')).toBe(true);
            expect(el2.classList.contains('animate')).toBe(true);
        });

        test('adds and removes classes from multiple selectors', () => {
            const el1 = createElement('#el1');
            const el2 = createElement('#el2');
            el1.classList.add('old');
            el2.classList.add('old');

            animateMultipleSelectors(['#el1', '#el2'], 'new', 'old');

            expect(el1.classList.contains('new')).toBe(true);
            expect(el1.classList.contains('old')).toBe(false);
            expect(el2.classList.contains('new')).toBe(true);
            expect(el2.classList.contains('old')).toBe(false);
        });
    });

    describe('clearAnimationClasses', () => {
        test('removes animation and hidden classes', () => {
            const el1 = createElement('#el1');
            const el2 = createElement('#el2');
            el1.classList.add('reverse-animation', 'hidden', 'other');
            el2.classList.add('reverse-animation', 'hidden');

            clearAnimationClasses(['#el1', '#el2']);

            expect(el1.classList.contains('reverse-animation')).toBe(false);
            expect(el1.classList.contains('hidden')).toBe(false);
            expect(el1.classList.contains('other')).toBe(true);
            expect(el2.classList.contains('reverse-animation')).toBe(false);
            expect(el2.classList.contains('hidden')).toBe(false);
        });
    });

    describe('navigateWithTransition', () => {
        test('handles single selector with navigation callback', () => {
            const element = createElement('#test');
            const callback = vi.fn();

            navigateWithTransition('#test', callback, 300);

            expect(element.classList.contains('reverse-animation')).toBe(true);
            expect(callback).not.toHaveBeenCalled();

            vi.advanceTimersByTime(1);
            expect(element.classList.contains('hidden')).toBe(false);
            expect(callback).not.toHaveBeenCalled();

            vi.advanceTimersByTime(299);
            expect(callback).toHaveBeenCalled();
        });

        test('handles array of selectors with navigation callback', () => {
            const el1 = createElement('#el1');
            const el2 = createElement('#el2');
            const callback = vi.fn();

            navigateWithTransition(['#el1', '#el2'], callback, 500);

            expect(el1.classList.contains('reverse-animation')).toBe(true);
            expect(el2.classList.contains('reverse-animation')).toBe(true);

            vi.advanceTimersByTime(1);
            vi.advanceTimersByTime(499);

            expect(callback).toHaveBeenCalled();
        });
    });
});
