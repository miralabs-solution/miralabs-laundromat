import { runEventBusPortContractTests } from '@laundro/ports/contracts/event-bus';
import { InMemoryEventBus } from '../index.js';

runEventBusPortContractTests('InMemoryEventBus', () => new InMemoryEventBus());
