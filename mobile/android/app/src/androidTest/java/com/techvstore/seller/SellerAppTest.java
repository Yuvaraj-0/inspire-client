package com.techvstore.seller;

import static org.junit.Assert.*;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class SellerAppTest {
    @Test
    public void handlesOnlyTheRegisteredGoogleReturnPath() {
        Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("com.techvstore.seller", app.getPackageName());
        Intent callback = new Intent(Intent.ACTION_VIEW, Uri.parse("techvstoreseller://auth/google"))
            .addCategory(Intent.CATEGORY_BROWSABLE).setPackage(app.getPackageName());
        assertNotNull(callback.resolveActivity(app.getPackageManager()));
        callback.setData(Uri.parse("techvstoreseller://auth/other"));
        assertNull(callback.resolveActivity(app.getPackageManager()));
    }
}
