import { createContext, useEffect, useState } from 'react';

export const ThemeContext = createContext({
    dark: false,
    toggle: () => { }
});

export const ThemeProvider = ({ children }) => {
    const [dark, setDark] = useState(() => {
        const saved = localStorage.getItem('darkTheme');
        return saved === 'true';
    });

    useEffect(() => {
        document.body.classList.toggle('dark-theme', dark);
        localStorage.setItem('darkTheme', dark);
    }, [dark]);

    const toggle = () => setDark(prev => !prev);

    return (
        <ThemeContext.Provider value={{ dark, toggle }}>
            {children}
        </ThemeContext.Provider>
    );
};
