/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // The "MindMesh" Brand Colors (Jira-Inspired)
        brand: {
          blue: '#0052CC',       // Primary Action (Buttons, Links) - The classic Jira Blue
          darkBlue: '#0747A6',   // Hover state for blue buttons
          purple: '#6554C0',     // AI Intelligence (for your Agents)
          lightPurple: '#EAE6FF',// Backgrounds for AI tags
        },
        // Professional Neutrals (for Text and Backgrounds)
        neutral: {
          900: '#172B4D',        // Main Headings (Very Dark Blue/Grey)
          700: '#44546F',        // Body Text (Softer Grey)
          500: '#626F86',        // Muted Text (Metadata/Timestamps)
          200: '#DFE1E6',        // Borders and Dividers
          100: '#F4F5F7',        // Page Background (The "Canvas")
          50: '#FAFBFC',         // Lightest Background
          white: '#FFFFFF',      // Card Backgrounds
        },
        // Status Colors (for Risk Analysis & Task States)
        ui: {
          success: '#36B37E',    // Green (Completed/Low Risk)
          warning: '#FFAB00',    // Yellow (Medium Risk)
          danger: '#FF5630',     // Red (High Risk/Blockers)
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'card': '0px 1px 2px rgba(9, 30, 66, 0.25)', // Jira-style subtle shadow
        'modal': '0px 8px 12px rgba(9, 30, 66, 0.15), 0px 0px 1px rgba(9, 30, 66, 0.31)', // Deep shadow for popups
      }
    },
  },
  plugins: [],
}