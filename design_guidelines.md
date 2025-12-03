# zkPay Node Design Guidelines

## Design Philosophy: "Encrypted Atelier"
A matte, sophisticated aesthetic that emphasizes privacy and security through subtle glassy effects, muted gradients, and precision typography. The design feels like a high-end cryptographic laboratory - clean, precise, and trustworthy.

## Color Palette

### Base Colors
- **Background**: Graphite `#0f1115` - Deep, nearly black base
- **Card/Surface**: Charcoal `#161922` - Elevated surfaces
- **Panel**: Slate Wash `#1c2130` - Secondary surfaces
- **Border**: `#262c3a` - Subtle separators

### Accent Colors
- **Primary**: Heliotrope Purple `#8058f8` - Main brand accent
- **Secondary**: Electric Teal `#3be8c6` - Success states, confirmations
- **Warning**: Citrine `#f5c542` - Alerts, caution states
- **Destructive**: Coral `#f55858` - Errors, danger

### Text Colors
- **Primary Text**: Off-White `#f4f6fb` - Main content
- **Secondary Text**: Muted `#a5afc7` - Descriptions, labels
- **Tertiary Text**: Dim `#6b7280` - Least emphasis

## Typography

### Font Families
- **Primary**: 'Inter', system-ui - UI text, headings, body
- **Monospace**: 'JetBrains Mono', monospace - Hashes, addresses, code

### Font Sizes
- Hero: 2.5rem (40px)
- H1: 1.75rem (28px)
- H2: 1.25rem (20px)
- Body: 0.9375rem (15px)
- Small: 0.8125rem (13px)
- Micro: 0.75rem (12px)

## Layout Architecture

### NO SIDEBAR - Vertical Canvas Layout
The UI uses a full-width vertical stack, NOT a traditional sidebar layout:

1. **Top Navigation Rail**: Minimal horizontal nav with pill toggles
2. **Hero Signal Canvas**: Brand banner with logo and encrypted motifs
3. **Content Panels**: Vertically stacked sections in a centered container

### Grid System
- Max content width: 1280px
- Container padding: 24px
- Panel gaps: 24px
- Card padding: 24px

## Component Patterns

### Glass Panels
Elevated surfaces with subtle glass effect:
- Semi-transparent backgrounds
- Subtle border glow
- Smooth border radius (10px)

### Privacy-Focused Elements
- Default blur on sensitive values with reveal toggle
- Monospace chips for hashes/commitments
- Proof badges with subtle pulse animation
- Shield/lock icons for encrypted states

### Chain Lane System
- Dual-tab structure: Solana | EVM
- EVM has nested network selector (Ethereum, Polygon, Arbitrum, Optimism, Base)
- Visual lane separation with accent borders

### Navigation Pills
Top nav uses rounded pill buttons:
- Full rounded (pill shape)
- Transparent default, primary accent when active
- Smooth transitions

## Spacing Scale
- xs: 4px
- sm: 8px
- md: 16px
- lg: 24px
- xl: 32px
- 2xl: 48px

## Border Radius
- Small: 6px (inputs, small elements)
- Medium: 10px (cards, panels)
- Large: 16px (modals, dialogs)
- Pill: 9999px (nav pills, badges)

## Brand Elements

### Logo
- Primary placement: Top-left of nav rail
- Use provided geometric anchor logo
- Monochrome treatment matching theme

## Animation Guidelines
- Duration: 150-200ms for micro-interactions
- Easing: cubic-bezier(0.4, 0, 0.2, 1)
- Subtle pulse for verification states
- Minimal decorative motion
