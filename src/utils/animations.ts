export const getElement = (selector: string) => document.querySelector(selector);

export const toggleClass = (
    selector: string,
    classToAdd: string,
    classToRemove?: string,
) => {
    const element = getElement(selector);
    if (element) {
        element.classList.add(classToAdd);
        if (classToRemove) {
            element.classList.remove(classToRemove);
        }
    }
};

export const removeClasses = (selector: string, ...classes: string[]) => {
    const element = getElement(selector);
    if (element) {
        classes.forEach((cls) => element.classList.remove(cls));
    }
};

export const playAnimationSequence = (
    SELECTORS_TO_ANIMATE: string[],
    addClasses: (selector: string) => void,
    removeClasses?: (selector: string) => void,
) => {
    SELECTORS_TO_ANIMATE.forEach((selector) => {
        addClasses(selector);
    });

    if (removeClasses) {
        setTimeout(() => {
            SELECTORS_TO_ANIMATE.forEach((selector) => {
                removeClasses(selector);
            });
        }, 1);
    }
};

export const playTransitionAnimation = (
    selectors: string | string[],
    animationDuration: number = 1000,
) => {
    const selectorList = Array.isArray(selectors) ? selectors : [selectors];
    
    selectorList.forEach((selector) => {
        toggleClass(selector, "reverse-animation", "");
        toggleClass(selector, "hidden", "");
        setTimeout(() => {
            removeClasses(selector, "hidden");
        }, 1);
    });

    return animationDuration;
};

export const animateMultipleSelectors = (
    selectors: string[],
    classToAdd: string,
    classToRemove?: string,
) => {
    selectors.forEach((selector) => {
        toggleClass(selector, classToAdd, classToRemove);
    });
};

export const clearAnimationClasses = (selectors: string[]) => {
    selectors.forEach((selector) => {
        removeClasses(selector, "reverse-animation", "hidden");
    });
};

export const navigateWithTransition = (
    selectors: string | string[],
    navigationCallback: () => void,
    animationDuration: number = 1000,
) => {
    const selectorList = Array.isArray(selectors) ? selectors : [selectors];
    
    selectorList.forEach((selector) => {
        toggleClass(selector, "reverse-animation", "");
        toggleClass(selector, "hidden", "");
        setTimeout(() => {
            removeClasses(selector, "hidden");
        }, 1);
    });

    setTimeout(() => {
        navigationCallback();
    }, animationDuration);
};