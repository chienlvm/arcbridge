// src/services/ipfs.service.ts
import { PinataSDK } from 'pinata-web3'
import { config } from '../config'

// Chuẩn hóa gateway: Chỉ lấy domain, không có https:// và không có dấu / ở cuối
const cleanGateway = config.PINATA_GATEWAY
  ? config.PINATA_GATEWAY.replace(/^https?:\/\//, '').replace(/\/$/, '')
  : 'gateway.pinata.cloud';

const pinata = new PinataSDK({
  pinataJwt: config.PINATA_JWT,
  pinataGateway: cleanGateway,
  pinataGatewayToken: config.PINATA_GATEWAY_TOKEN
})

const ALLOWED_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'application/pdf', 'text/plain', 'text/markdown', 'application/json',
])
const MAX_SIZE = 10 * 1024 * 1024  // 10MB

export class IpfsService {
  async uploadFile(file: Buffer, filename: string, mimeType: string) {
    if (!ALLOWED_TYPES.has(mimeType)) {
      throw new Error(`File type not allowed: ${mimeType}`)
    }
    if (file.byteLength > MAX_SIZE) {
      throw new Error(`File too large: max 10MB`)
    }

    const blob = new Blob([file], { type: mimeType })
    const result = await pinata.upload.file(
      new File([blob], filename, { type: mimeType })
    )

    // Pinata SDK returns IpfsHash, not cid
    const cid = (result as any).IpfsHash || (result as any).cid;

    return {
      cid,
      url: `https://${cleanGateway}/ipfs/${cid}`,
      filename,
      sizeBytes: file.byteLength,
      mimeType,
    }
  }

  async uploadJson(data: object): Promise<string> {
    const result = await pinata.upload.json(data)
    // Pinata SDK returns IpfsHash, not cid
    const cid = (result as any).IpfsHash || (result as any).cid;
    if (!cid) {
      console.error('[IPFS] Upload failed, result:', result);
      throw new Error('IPFS Upload failed: No CID returned');
    }
    return cid
  }

  async getContent(cid: string) {
    if (!cid || typeof cid !== 'string') {
      throw new Error(`Invalid CID provided: ${cid}`);
    }

    const cleanCid = cid.trim();

    // Basic IPFS CID validation (Qm... for CIDv0, ba... for CIDv1)
    const isIpfsCid = /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|ba[A-Za-z2-7]{57}|f[0-9a-fA-F]{50,})$/.test(cleanCid);

    if (!isIpfsCid) {
      console.warn(`[IPFS] Invalid CID format detected: "${cleanCid.substring(0, 50)}..."`);

      // Legacy Fallback: If it's a base64 string, try to decode it
      try {
        const decoded = Buffer.from(cleanCid, 'base64').toString('utf-8');
        if (decoded.includes('<') || decoded.includes('{')) {
          console.info('[IPFS] Successfully decoded legacy content from "CID" string');
          return { content: decoded, type: 'legacy_fallback' };
        }
      } catch (e) {
        // Not base64 or failed to decode
      }

      throw new Error(`Invalid IPFS CID format: ${cleanCid}`);
    }

    console.log(`[IPFS] Fetching content for CID: "${cleanCid}"`);

    // 1. Try Dedicated Gateway first (Best performance/reliability)
    try {
      const url = `https://${cleanGateway}/ipfs/${cleanCid}${config.PINATA_GATEWAY_TOKEN ? `?pinataGatewayToken=${config.PINATA_GATEWAY_TOKEN}` : ''}`;
      const response = await fetch(url);
      
      if (response.ok) {
        const contentType = response.headers.get('content-type');
        if (contentType?.includes('application/json')) {
          return await response.json();
        }
        return await response.text();
      }
      
      console.warn(`[IPFS] Dedicated gateway failed with status ${response.status}. Trying fallback...`);
    } catch (error: any) {
      console.warn(`[IPFS] Dedicated gateway request error: ${error.message}. Trying fallback...`);
    }

    // 2. Fallback to public Pinata gateway (Always available for public content)
    try {
      const fallbackUrl = `https://gateway.pinata.cloud/ipfs/${cleanCid}`;
      const response = await fetch(fallbackUrl);
      if (response.ok) {
        const contentType = response.headers.get('content-type');
        if (contentType?.includes('application/json')) {
          return await response.json();
        }
        return await response.text();
      }
    } catch (error: any) {
      console.error(`[IPFS] Fallback gateway error: ${error.message}`);
    }

    throw new Error(`Failed to fetch IPFS content for CID: ${cleanCid} from all available gateways`);
  }


  getGatewayUrl(cid: string): string {
    return `https://${cleanGateway}/ipfs/${cid}`
  }
}

export const ipfsService = new IpfsService()
