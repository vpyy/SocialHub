import React, { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Mic, MicOff, Video, VideoOff, SwitchCamera,
  Volume2, VolumeX, PictureInPicture2, Phone, PhoneOff, X
} from 'lucide-react'
import { CALL_STATES } from '../utils/callStateMachine'

export default function AdvancedCallModal({
  callState,
  stateManager,
  controls,
  onDecline,
  onAccept,
  onEnd,
  onMuteToggle,
  onVideoToggle,
  onSwitchCamera,
  onSpeakerToggle,
  onPiPToggle,
  otherUser,
  localStream,
  remoteStream
}) {
  const { t } = useTranslation()
  const shouldReduceMotion = useReducedMotion()
  const [duration, setDuration] = useState('00:00')
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoEnabled, setIsVideoEnabled] = useState(true)
  const [isSpeakerOn, setIsSpeakerOn] = useState(true)
  const [isPiPEnabled, setIsPiPEnabled] = useState(false)
  const localVideoRef = useRef(null)
  const remoteVideoRef = useRef(null)
  const remoteAudioRef = useRef(null)
  const durationIntervalRef = useRef(null)

  const state = stateManager?.getState()
  const isIncoming = state === CALL_STATES.RINGING || callState.status === 'incoming'
  const isConnected = state === CALL_STATES.CONNECTED || callState.status === 'connected'
  const isCalling = state === CALL_STATES.CALLING || state === CALL_STATES.CONNECTING || callState.status === 'calling' || callState.status === 'connecting'

  // Attach local stream to local video element
  useEffect(() => {
    if (localStream && localVideoRef.current) {
      localVideoRef.current.srcObject = localStream
    }
  }, [localStream, callState.type, isConnected])

  // Attach remote stream to remote video/audio element
  useEffect(() => {
    if (remoteStream) {
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream
      }
    }
  }, [remoteStream, isConnected, callState.type])

  // Update duration
  useEffect(() => {
    if ((isConnected || callState.status === 'connected') && stateManager) {
      durationIntervalRef.current = setInterval(() => {
        const formatted = stateManager.formatDuration(stateManager.callData.duration)
        setDuration(formatted)
      }, 1000)
    }

    return () => {
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current)
      }
    }
  }, [isConnected, callState.status, stateManager])

  if (!callState.active) return null

  const handleMuteClick = async () => {
    try {
      const muted = await onMuteToggle?.()
      setIsMuted(muted)
    } catch (error) {
      console.error('Failed to toggle mute:', error)
    }
  }

  const handleVideoClick = async () => {
    try {
      const enabled = await onVideoToggle?.()
      setIsVideoEnabled(enabled)
    } catch (error) {
      console.error('Failed to toggle video:', error)
    }
  }

  const handleCameraClick = async () => {
    try {
      await onSwitchCamera?.()
    } catch (error) {
      console.error('Failed to switch camera:', error)
    }
  }

  const handleSpeakerClick = async () => {
    try {
      const enabled = await onSpeakerToggle?.()
      setIsSpeakerOn(enabled)
    } catch (error) {
      console.error('Failed to toggle speaker:', error)
    }
  }

  const handlePiPClick = async () => {
    try {
      if (!isPiPEnabled && localVideoRef.current) {
        await onPiPToggle?.(localVideoRef.current)
        setIsPiPEnabled(true)
      } else {
        await document.exitPictureInPicture?.()
        setIsPiPEnabled(false)
      }
    } catch (error) {
      console.error('Failed to toggle PiP:', error)
    }
  }

  const isVideoConnected = callState.type === 'VIDEO' && isConnected

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-slate-950/90 backdrop-blur-md">
      {/* Ambient Glassmorphism Gradient & Blobs */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 pointer-events-none" />
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-500/25 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-purple-500/25 blur-3xl pointer-events-none" />

      {/* Video containers */}
      <div className="absolute inset-0 flex items-center justify-center">
        {/* Remote video (full screen) */}
        {isVideoConnected && (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
            data-remote-video
          />
        )}

        {/* Local video (picture in picture) */}
        {callState.type === 'VIDEO' && (
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`absolute ${
              isPiPEnabled
                ? 'hidden'
                : 'bottom-28 right-4 sm:bottom-6 sm:right-6 w-32 h-44 sm:w-40 sm:h-56 rounded-2xl border-2 border-white/30 shadow-2xl shadow-black/40'
            } bg-black/80 object-cover z-20`}
            data-local-video
          />
        )}
      </div>

      {/* Content overlay */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.22 }}
        className="relative z-10 w-full h-full flex flex-col items-center justify-between p-6 sm:p-8"
      >
        {/* Top section - Glass User info & Status */}
        <div
          className={`text-center text-slate-100 bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl shadow-black/30 transition-all ${
            isVideoConnected
              ? 'rounded-2xl px-6 py-3 flex items-center gap-4'
              : 'rounded-3xl px-8 py-7 max-w-sm w-full mt-6'
          }`}
        >
          <div className={isVideoConnected ? '' : 'mb-4'}>
            <div
              className={`${
                isVideoConnected ? 'w-12 h-12' : 'w-24 h-24 mx-auto'
              } rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center overflow-hidden border-2 border-white/40 shadow-lg`}
            >
              {otherUser?.avatarUrl ? (
                <img
                  src={otherUser.avatarUrl}
                  alt={otherUser.displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className={`${isVideoConnected ? 'text-lg' : 'text-4xl'} font-bold text-white`}>
                  {(otherUser?.displayName || 'U').charAt(0).toUpperCase()}
                </span>
              )}
            </div>
          </div>

          <div className={isVideoConnected ? 'text-left' : 'text-center'}>
            <h2 className={`${isVideoConnected ? 'text-lg' : 'text-2xl sm:text-3xl'} font-bold text-white mb-1`}>
              {otherUser?.displayName || 'User'}
            </h2>

            {/* Status message */}
            <div className={isVideoConnected ? '' : 'mb-2'}>
              {isIncoming && (
                <p className="text-sm sm:text-base text-indigo-200 animate-pulse">{t('messages.incomingCall')}...</p>
              )}
              {isCalling && state !== CALL_STATES.CONNECTING && (
                <p className="text-sm sm:text-base text-indigo-200 animate-pulse">
                  {callState.type === 'VOICE' ? t('messages.voiceCall') : t('messages.videoCall')}...
                </p>
              )}
              {state === CALL_STATES.CONNECTING && (
                <p className="text-sm sm:text-base text-indigo-200 animate-pulse">{t('common.loading')}</p>
              )}
              {isConnected && (
                <p className="text-base sm:text-lg font-semibold text-emerald-300">{duration}</p>
              )}
              {state === CALL_STATES.FAILED && (
                <p className="text-sm sm:text-base text-rose-300">{t('messages.callError')}</p>
              )}
              {state === CALL_STATES.BUSY && (
                <p className="text-sm sm:text-base text-amber-300">{t('messages.offline')}</p>
              )}
              {state === CALL_STATES.MISSED && (
                <p className="text-sm sm:text-base text-amber-300">{t('messages.missedCall')}</p>
              )}
            </div>

            {!isVideoConnected && (
              <p className="text-slate-300 text-xs sm:text-sm flex items-center justify-center gap-1.5 mt-1">
                {callState.type === 'VOICE' ? <Mic size={15} /> : <Video size={15} />}
                <span>{callState.type === 'VOICE' ? t('messages.voiceCall') : t('messages.videoCall')}</span>
              </p>
            )}
          </div>
        </div>

        {/* Bottom section - Glass Control Dock */}
        <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl px-6 py-4 shadow-2xl shadow-black/30 flex flex-col items-center gap-5 mb-2">
          {/* Advanced controls (only when connected) */}
          {isConnected && (
            <div className="flex gap-3 sm:gap-4 items-center justify-center flex-wrap">
              {/* Mute button */}
              <button
                onClick={handleMuteClick}
                className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center transition-all hover:scale-105 border ${
                  isMuted
                    ? 'bg-rose-500/80 hover:bg-rose-600 border-rose-400/50'
                    : 'bg-white/15 hover:bg-white/25 border-white/20'
                } text-white`}
                title={isMuted ? t('messages.unmute') : t('messages.mute')}
              >
                {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
              </button>

              {/* Video toggle (only for video calls) */}
              {callState.type === 'VIDEO' && (
                <button
                  onClick={handleVideoClick}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center transition-all hover:scale-105 border ${
                    isVideoEnabled
                      ? 'bg-white/15 hover:bg-white/25 border-white/20'
                      : 'bg-rose-500/80 hover:bg-rose-600 border-rose-400/50'
                  } text-white`}
                  title={t('messages.videoCall')}
                >
                  {isVideoEnabled ? <Video size={20} /> : <VideoOff size={20} />}
                </button>
              )}

              {/* Switch camera (only for video calls) */}
              {callState.type === 'VIDEO' && isVideoEnabled && (
                <button
                  onClick={handleCameraClick}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center transition-all hover:scale-105"
                  title="Switch camera"
                >
                  <SwitchCamera size={20} />
                </button>
              )}

              {/* Speaker button */}
              <button
                onClick={handleSpeakerClick}
                className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center transition-all hover:scale-105 border ${
                  isSpeakerOn
                    ? 'bg-white/15 hover:bg-white/25 border-white/20'
                    : 'bg-amber-500/80 hover:bg-amber-600 border-amber-400/50'
                } text-white`}
                title={isSpeakerOn ? t('messages.mute') : t('messages.unmute')}
              >
                {isSpeakerOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
              </button>

              {/* Picture in Picture (only for video calls) */}
              {callState.type === 'VIDEO' && (
                <button
                  onClick={handlePiPClick}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center transition-all hover:scale-105 border ${
                    isPiPEnabled
                      ? 'bg-gradient-to-r from-indigo-600 to-purple-600 border-indigo-400/50'
                      : 'bg-white/15 hover:bg-white/25 border-white/20'
                  } text-white`}
                  title="Picture in Picture"
                >
                  <PictureInPicture2 size={20} />
                </button>
              )}
            </div>
          )}

          {/* Primary action buttons */}
          <div className="flex gap-6 justify-center">
            {isIncoming && (
              <>
                <button
                  onClick={onDecline}
                  className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 hover:scale-105 text-white flex items-center justify-center transition-transform shadow-xl shadow-rose-500/30 border border-white/20"
                  title={t('messages.declinedCall')}
                >
                  <PhoneOff size={26} />
                </button>

                <button
                  onClick={onAccept}
                  className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 hover:scale-105 text-white flex items-center justify-center transition-transform shadow-xl shadow-emerald-500/30 border border-white/20"
                  title={t('common.confirm')}
                >
                  {callState.type === 'VOICE' ? <Phone size={26} /> : <Video size={26} />}
                </button>
              </>
            )}

            {(isCalling || isConnected) && (
              <button
                onClick={onEnd}
                className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 hover:scale-105 text-white flex items-center justify-center transition-transform shadow-xl shadow-rose-500/30 border border-white/20"
                title={t('messages.endedCall')}
              >
                <PhoneOff size={26} />
              </button>
            )}

            {(state === CALL_STATES.FAILED || state === CALL_STATES.BUSY || state === CALL_STATES.MISSED) && (
              <button
                onClick={onEnd}
                className="w-16 h-16 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center transition-transform hover:scale-105 shadow-xl"
                title={t('common.close')}
              >
                <X size={26} />
              </button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Remote audio element */}
      <audio
        ref={remoteAudioRef}
        autoPlay
        playsInline
        data-remote-audio
        style={{ display: 'none' }}
      />
    </div>
  )
}
