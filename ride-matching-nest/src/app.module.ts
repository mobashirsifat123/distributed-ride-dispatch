import { Module } from '@nestjs/common';
import { DriversModule } from './modules/drivers/drivers.module';
import { MatchingModule } from './modules/matching/matching.module';
import { RidesModule } from './modules/rides/rides.module';
import { EventsModule } from './events/events.module';
import { ObservabilityModule } from './observability/observability.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    ObservabilityModule,
    EventsModule,
    AuthModule,
    HealthModule,
    DriversModule,
    MatchingModule,
    RidesModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule { }
