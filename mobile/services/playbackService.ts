import TrackPlayer, { AppKilledPlaybackBehavior, Capability, Event } from 'react-native-track-player';
import { useRemoteConnectStore } from '@/stores/useRemoteConnectStore';

// Minimalistic PlaybackService to isolate event bridge issues
export async function PlaybackService() {
    // console.warn('[PlaybackService] Service is booting (Headless Context)...');

    // --- RE-REGISTER CAPABILITIES FROM BACKGROUND ---
    // This helps Android 13/14 bridge the gap between main app and headless task
    try {
        await TrackPlayer.updateOptions({
            icon: require('../assets/images/vibra-white.png'),
            android: {
                appKilledPlaybackBehavior: AppKilledPlaybackBehavior.ContinuePlayback,
                alwaysPauseOnInterruption: true,
                // @ts-ignore
                stopForegroundServiceOnPause: false,
            },
            capabilities: [
                Capability.Play,
                Capability.Pause,
                Capability.SkipToNext,
                Capability.SkipToPrevious,
                Capability.SeekTo,
                Capability.Stop,
            ],
            compactCapabilities: [
                Capability.Play,
                Capability.Pause,
                Capability.SkipToNext,
            ],
            notificationCapabilities: [
                Capability.Play,
                Capability.Pause,
                Capability.SkipToNext,
                Capability.SkipToPrevious,
                Capability.SeekTo,
                Capability.Stop,
            ],
        });
        // console.warn('[PlaybackService] updateOptions applied from background.');
    } catch (e) {
        // console.error('[PlaybackService] Failed to updateOptions:', e);
    }

    // --- Remote Event Listeners (using direct strings to be safe) ---

    // @ts-ignore
    TrackPlayer.addEventListener('remote-play', async () => {
        const remote = useRemoteConnectStore.getState();
        if (remote.selectedDeviceId) {
            await remote.sendCommand('play');
            return;
        }
        await TrackPlayer.play();
    });

    // @ts-ignore
    TrackPlayer.addEventListener('remote-pause', async () => {
        const remote = useRemoteConnectStore.getState();
        if (remote.selectedDeviceId) {
            await remote.sendCommand('pause');
            return;
        }
        await TrackPlayer.pause();
    });

    // @ts-ignore
    TrackPlayer.addEventListener('remote-next', async () => {
        const remote = useRemoteConnectStore.getState();
        if (remote.selectedDeviceId) {
            await remote.sendCommand('next');
            return;
        }
        await TrackPlayer.skipToNext();
    });

    // @ts-ignore
    TrackPlayer.addEventListener('remote-previous', async () => {
        const remote = useRemoteConnectStore.getState();
        if (remote.selectedDeviceId) {
            await remote.sendCommand('previous');
            return;
        }
        await TrackPlayer.skipToPrevious();
    });

    // @ts-ignore
    TrackPlayer.addEventListener('remote-stop', async () => {
        const remote = useRemoteConnectStore.getState();
        if (remote.selectedDeviceId) {
            await remote.sendCommand('pause');
            return;
        }
        await TrackPlayer.stop();
    });

    // @ts-ignore
    TrackPlayer.addEventListener('remote-seek', async (event: any) => {
        const remote = useRemoteConnectStore.getState();
        if (remote.selectedDeviceId) {
            const target = remote.devices.find(d => d.deviceId === remote.selectedDeviceId);
            await remote.sendCommand('seek', {
                position: event.position,
                expectedTrackId: target?.track?.id,
            });
            return;
        }
        await TrackPlayer.seekTo(event.position);
    });

    // @ts-ignore
    TrackPlayer.addEventListener('remote-jump-forward', async (event: any) => {
        // console.warn('[PlaybackService] EVENT: remote-jump-forward');
        const pos = await TrackPlayer.getPosition();
        await TrackPlayer.seekTo(pos + (event.interval || 15));
    });

    // @ts-ignore
    TrackPlayer.addEventListener('remote-jump-backward', async (event: any) => {
        // console.warn('[PlaybackService] EVENT: remote-jump-backward');
        const pos = await TrackPlayer.getPosition();
        await TrackPlayer.seekTo(Math.max(0, pos - (event.interval || 15)));
    });

    // --- Observer Listeners ---
    TrackPlayer.addEventListener(Event.PlaybackState, (event) => {
        // console.log('[PlaybackService] Native State Change:', event.state);
    });

    TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, (event) => {
        // console.log('[PlaybackService] Native Track Change:', event.track?.title || 'None');
    });

    // console.warn('[PlaybackService] Listeners registered successfully.');
}
