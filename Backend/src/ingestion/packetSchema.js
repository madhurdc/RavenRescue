// Mirrors PRD Section 9 (Emergency Form Fields) and Section 10 (Packet Structure).
const EMERGENCY_TYPES = ['MEDICAL', 'FIRE', 'TRAPPED', 'FOOD', 'WATER', 'SHELTER', 'OTHER'];
const PRIORITIES = ['LOW', 'MEDIUM', 'CRITICAL'];

/**
 * Validates a raw packet (as it would arrive over serial from the gateway)
 * and normalizes it into a clean shape ready for the database layer.
 *
 * Accepts `type` (as used in the PRD's example packet) as an alias for
 * `emergencyType`, since firmware and future code may use either name.
 */
function validatePacket(packet) {
  const errors = [];

  if (!packet || typeof packet !== 'object') {
    return { valid: false, errors: ['Packet must be a JSON object'] };
  }

  const messageId = packet.messageId;
  const sourceNode = packet.sourceNode;
  const emergencyType = String(packet.type ?? packet.emergencyType ?? '').toUpperCase();
  const priority = String(packet.priority ?? '').toUpperCase();
  const peopleCount = Number(packet.peopleCount);
  const location = packet.location;
  const hopCount = packet.hopCount != null ? Number(packet.hopCount) : 0;

  if (!messageId || typeof messageId !== 'string') {
    errors.push('messageId is required and must be a string');
  }
  if (!sourceNode || typeof sourceNode !== 'string') {
    errors.push('sourceNode is required and must be a string');
  }
  if (!EMERGENCY_TYPES.includes(emergencyType)) {
    errors.push(`type must be one of: ${EMERGENCY_TYPES.join(', ')}`);
  }
  if (!PRIORITIES.includes(priority)) {
    errors.push(`priority must be one of: ${PRIORITIES.join(', ')}`);
  }
  if (!Number.isInteger(peopleCount) || peopleCount < 1 || peopleCount > 15) {
    errors.push('peopleCount must be an integer between 1 and 15');
  }
  if (!location || typeof location !== 'string') {
    errors.push('location is required and must be a string');
  }
  if (!Number.isInteger(hopCount) || hopCount < 0) {
    errors.push('hopCount must be a non-negative integer');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    data: {
      messageId,
      sourceNode,
      emergencyType,
      priority,
      peopleCount,
      location,
      hopCount,
      elderlyOrDisability: Boolean(packet.elderlyOrDisability),
      immediateRescue: Boolean(packet.immediateRescue),
      timestamp: packet.timestamp ?? null,
      expiryTime: packet.expiryTime ?? null,
    },
  };
}

module.exports = { validatePacket, EMERGENCY_TYPES, PRIORITIES };
