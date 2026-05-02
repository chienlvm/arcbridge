import { Helmet } from 'react-helmet-async';

export const SEO_CONFIG = {
  default: {
    title: 'ArcBridge - Cross-Chain USDC Bridge',
    description: 'Fast, secure cross-chain USDC transfers powered by Circle CCTP. Sub-second finality.',
    image: 'https://arcbridge.app/og-image.png',
    url: 'https://arcbridge.app',
  },
  pages: {
    '/': {
      title: 'ArcBridge - Native USDC Interoperability',
      description: 'Bridge USDC across Ethereum, Base, Arbitrum and Arc Network with zero slippage.',
    },
    '/token': {
      title: 'Bridge Assets - ArcBridge',
      description: 'The most efficient way to bridge USDC and other assets to Arc Network.',
    },
    '/zkmessenger': {
      title: 'ZK Messenger - Secure Cross-Chain Messaging',
      description: 'Send encrypted messages and files across chains on Arc Network.',
    },
  },
};

interface PageHeadProps {
  title?: string;
  description?: string;
  image?: string;
}

export function PageHead({ title, description, image }: PageHeadProps) {
  const currentTitle = title || SEO_CONFIG.default.title;
  const currentDesc = description || SEO_CONFIG.default.description;
  const currentImg = image || SEO_CONFIG.default.image;

  return (
    <Helmet>
      <title>{currentTitle}</title>
      <meta name="description" content={currentDesc} />
      
      {/* Open Graph */}
      <meta property="og:title" content={currentTitle} />
      <meta property="og:description" content={currentDesc} />
      <meta property="og:image" content={currentImg} />
      <meta property="og:type" content="website" />
      
      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={currentTitle} />
      <meta name="twitter:description" content={currentDesc} />
      <meta name="twitter:image" content={currentImg} />
    </Helmet>
  );
}
