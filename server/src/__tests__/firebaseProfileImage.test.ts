import { profileImageObjectPathFromUrl } from '../config/firebase';

describe('profileImageObjectPathFromUrl', () => {
  const bucket = 'sharelove.appspot.com';

  it('Firebase 다운로드 토큰 URL에서 본인 객체 경로를 추출한다', () => {
    const url =
      'https://firebasestorage.googleapis.com/v0/b/sharelove.appspot.com/o/' +
      'profile-images%2Fuser-1%2F1710000000000?alt=media&token=secret';

    expect(profileImageObjectPathFromUrl('user-1', url, bucket)).toBe(
      'profile-images/user-1/1710000000000',
    );
  });

  it('Google Storage 업로드 URL 형식도 처리한다', () => {
    const url =
      'https://storage.googleapis.com/sharelove.appspot.com/profile-images/user-1/photo';

    expect(profileImageObjectPathFromUrl('user-1', url, bucket)).toBe(
      'profile-images/user-1/photo',
    );
  });

  it('다른 사용자나 다른 버킷의 객체는 삭제 대상으로 인정하지 않는다', () => {
    expect(
      profileImageObjectPathFromUrl(
        'user-1',
        'https://storage.googleapis.com/sharelove.appspot.com/profile-images/user-2/photo',
        bucket,
      ),
    ).toBeNull();
    expect(
      profileImageObjectPathFromUrl(
        'user-1',
        'https://storage.googleapis.com/other.appspot.com/profile-images/user-1/photo',
        bucket,
      ),
    ).toBeNull();
  });

  it('유효하지 않은 URL은 거부한다', () => {
    expect(profileImageObjectPathFromUrl('user-1', 'not-a-url', bucket)).toBeNull();
  });
});
